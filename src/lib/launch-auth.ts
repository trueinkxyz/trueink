import { recoverMessageAddress } from "viem";
import { ZERO, type NetworkId } from "./chains";
import { explorerGetOptional } from "./blockscout";
import { decodeAddress, rpc } from "./rpc";
import { listingPayloadHash, registrationMessage, type ListingFields } from "./listing";
import { sql } from "./db";

export async function issueChallenge(network: NetworkId, address: string): Promise<{ nonce: string; issuedAt: number }> {
  const nonce = crypto.randomUUID();
  const issuedAt = Math.floor(Date.now() / 1000);
  await sql(
    `insert into launch_challenges (nonce, network, address, issued_at, expires_at)
     values ($1, $2, $3, $4, now() + interval '10 minutes')`,
    [nonce, network, address, issuedAt],
  );
  return { nonce, issuedAt };
}

export async function verifyLaunchSignature(input: {
  network: NetworkId;
  address: string;
  nonce: string;
  signature: string;
  fields: ListingFields;
}): Promise<{ ok: true; signer: string } | { ok: false; status: 401 | 403; error: string }> {
  if (!/^0x[a-fA-F0-9]{130}$/.test(input.signature)) {
    return { ok: false, status: 401, error: "A wallet signature is required." };
  }
  const rows = await sql<{ nonce: string; network: string; address: string; issued_at: string | number; used_at: string | null; expires_at: string }>(
    `select nonce, network, address, issued_at, used_at, expires_at
     from launch_challenges where nonce = $1`,
    [input.nonce],
  );
  const challenge = rows[0];
  if (!challenge || challenge.used_at) {
    return { ok: false, status: 401, error: "Registration challenge is missing or already used." };
  }
  if (challenge.network !== input.network || challenge.address !== input.address) {
    return { ok: false, status: 401, error: "Registration challenge does not match this token." };
  }
  if (new Date(challenge.expires_at).getTime() < Date.now()) {
    return { ok: false, status: 401, error: "Registration challenge expired." };
  }

  const issuedAt = Number(challenge.issued_at);
  const payloadHash = listingPayloadHash(input.fields);
  const message = registrationMessage({
    network: input.network,
    address: input.address,
    nonce: input.nonce,
    issuedAt,
    payloadHash,
  });

  let signer: string;
  try {
    signer = (await recoverMessageAddress({ message, signature: input.signature as `0x${string}` })).toLowerCase();
  } catch {
    return { ok: false, status: 401, error: "Wallet signature could not be verified." };
  }

  const controllers = await tokenControllers(input.network, input.address);
  if (!controllers.has(signer)) {
    return { ok: false, status: 403, error: "Signer is not the token deployer or current owner." };
  }

  const consumed = await sql<{ nonce: string }>(
    `update launch_challenges set used_at = now()
     where nonce = $1 and used_at is null and expires_at > now()
     returning nonce`,
    [input.nonce],
  );
  if (!consumed[0]) return { ok: false, status: 401, error: "Registration challenge is missing or already used." };
  return { ok: true, signer };
}

async function tokenControllers(network: NetworkId, address: string): Promise<Set<string>> {
  const controllers = new Set<string>();
  const info = await explorerGetOptional<{ creator_address_hash?: string | null }>(network, `/api/v2/addresses/${address}`);
  const creator = info?.creator_address_hash?.toLowerCase();
  if (creator && creator !== ZERO) controllers.add(creator);

  const owner = await readAddressCall(network, address, "0x8da5cb5b");
  if (owner && owner !== ZERO) controllers.add(owner);

  // launcher()
  const launcher = await readAddressCall(network, address, "0x16eebd1e");
  if (launcher && launcher !== ZERO) controllers.add(launcher);

  if (controllers.size === 0) {
    // Fall back to the creation transaction sender when the explorer is unavailable.
    try {
      const latest = await rpc<string>(network, "eth_getCode", [address, "latest"]);
      if (latest && latest !== "0x") {
        const block = await creationSender(network, address);
        if (block) controllers.add(block);
      }
    } catch {
      /* leave empty; caller rejects */
    }
  }
  return controllers;
}

async function readAddressCall(network: NetworkId, address: string, selector: string): Promise<string | null> {
  try {
    const raw = await rpc<string>(network, "eth_call", [{ to: address, data: selector }, "latest"]);
    return decodeAddress(raw);
  } catch {
    return null;
  }
}

async function creationSender(network: NetworkId, address: string): Promise<string | null> {
  const info = await explorerGetOptional<{ creation_transaction_hash?: string | null }>(
    network,
    `/api/v2/addresses/${address}`,
  );
  if (!info?.creation_transaction_hash) return null;
  try {
    const tx = await rpc<{ from?: string }>(network, "eth_getTransactionByHash", [info.creation_transaction_hash]);
    return tx?.from?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}
