import { NextResponse } from "next/server";
import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { sql } from "@/lib/db";
import { verifyLaunchSignature } from "@/lib/launch-auth";
import { pruneLaunchChallenges } from "@/lib/challenges";
import { allow, clientKey } from "@/lib/limit";
import { artworkDigest, listingFromInput } from "@/lib/listing";
import { decodeString, rpc } from "@/lib/rpc";
import { scanToken } from "@/lib/scan";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!allow(`launch:${clientKey(request)}`, 8, 60_000)) {
    return NextResponse.json({ error: "Too many launch registrations." }, { status: 429 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const nonce = typeof body.nonce === "string" ? body.nonce.trim() : "";
  const signature = typeof body.signature === "string" ? body.signature.trim() : "";
  if (!nonce || !signature) {
    return NextResponse.json({ error: "A wallet signature is required to register a launch." }, { status: 401 });
  }
  if (!/^0x[a-fA-F0-9]{130}$/.test(signature)) {
    return NextResponse.json({ error: "Wallet signature could not be verified." }, { status: 401 });
  }

  const address = normalizeAddress(body.address);
  const network = parseNetwork(body.network);
  if (!address) return NextResponse.json({ error: "Token address is required." }, { status: 400 });

  let artworkMime: string | null = null;
  let artworkBytes: Buffer | null = null;
  let artworkHash = "";
  if (typeof body.artworkBase64 === "string" && body.artworkBase64.length > 0) {
    const match = body.artworkBase64.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return NextResponse.json({ error: "Artwork must be a PNG, JPEG, or WebP data URL." }, { status: 400 });
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 180_000) return NextResponse.json({ error: "Artwork must be under 180 KB." }, { status: 400 });
    artworkMime = match[1];
    artworkBytes = bytes;
    artworkHash = artworkDigest(body.artworkBase64);
  }

  const fields = listingFromInput({
    network,
    address,
    name: body.name,
    symbol: body.symbol,
    description: body.description,
    githubUrl: body.githubUrl,
    websiteUrl: body.websiteUrl,
    xHandle: body.xHandle,
    manifestHash: body.manifestHash,
    artworkHash,
  });
  if (!fields.name || !fields.symbol) {
    return NextResponse.json({ error: "Name and symbol are required." }, { status: 400 });
  }

  await pruneLaunchChallenges();
  const verified = await verifyLaunchSignature({
    network,
    address,
    nonce,
    signature,
    fields,
  });
  if (!verified.ok) return NextResponse.json({ error: verified.error }, { status: verified.status });

  const code = await rpc<string>(network, "eth_getCode", [address, "latest"]);
  if (!code || code === "0x") return NextResponse.json({ error: "No contract at that address yet." }, { status: 400 });

  let tag: string | null = null;
  try {
    const raw = await rpc<string>(network, "eth_call", [{ to: address, data: "0x305ae75d" }, "latest"]);
    tag = decodeString(raw);
  } catch {
    tag = null;
  }
  if (tag !== "TrueInkToken/1") {
    return NextResponse.json({ error: "That contract does not report the TrueInkToken tag." }, { status: 400 });
  }

  await sql(
    `insert into launches (network, address, creator, name, symbol, description, github_url, website_url, x_handle, manifest_hash, artwork_mime, artwork_bytes)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     on conflict (network, address) do update set
       creator = excluded.creator,
       description = excluded.description,
       github_url = excluded.github_url,
       website_url = excluded.website_url,
       x_handle = excluded.x_handle,
       manifest_hash = excluded.manifest_hash,
       artwork_mime = coalesce(excluded.artwork_mime, launches.artwork_mime),
       artwork_bytes = coalesce(excluded.artwork_bytes, launches.artwork_bytes)`,
    [
      network,
      address,
      verified.signer,
      fields.name,
      fields.symbol,
      fields.description || null,
      fields.githubUrl || null,
      fields.websiteUrl || null,
      fields.xHandle || null,
      fields.manifestHash || null,
      artworkMime,
      artworkBytes,
    ],
  );

  await pruneLaunchChallenges();
  const scan = await scanToken(network, address, { fresh: true });
  return NextResponse.json({ ok: true, scan });
}
