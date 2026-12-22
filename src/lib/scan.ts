import { DEAD, NETWORKS, ZERO, type NetworkId } from "./chains";
import { explorerGetOptional } from "./blockscout";
import { decodeAddress, decodeString, hexToBigInt, rpc } from "./rpc";
import { scoreToken, type Flag } from "./score";
import { sql } from "./db";

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const IMPL_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const ADMIN_SLOT = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";

const SELECTORS: Record<string, string[]> = {
  mint: ["40c10f19", "a0712d68", "449a52f8", "4e6ec247"],
  blacklist: ["f9f92be4", "0ecb93c0", "44337ea1", "e4997dc5", "537df3b6"],
  pause: ["8456cb59", "3f4ba83a", "5cffe9de"],
  fee: ["69fe0e2d", "8cd09d50", "c0246668", "061c82d0", "dc1052e2"],
  pull: ["79cc6790", "9dc29fac", "f5298aca"],
};

const ABI_PATTERNS: { id: string; re: RegExp }[] = [
  { id: "mint", re: /^(mint|issue|increaseSupply)/i },
  { id: "blacklist", re: /(blacklist|blocklist|denylist|isBlacklisted|addBot)/i },
  { id: "pause", re: /^(pause|unpause|setPaused)$/i },
  { id: "fee", re: /(setFee|setTax|updateFee|setBuyFee|setSellFee|feePercent)/i },
  { id: "pull", re: /(burnFrom|rescue|withdrawToken|recoverERC20|pull)/i },
];

type ExplorerAddress = {
  creator_address_hash?: string | null;
  creation_transaction_hash?: string | null;
  is_contract?: boolean;
  is_verified?: boolean;
  name?: string | null;
  proxy_type?: string | null;
  implementations?: { address_hash?: string; name?: string }[];
  token?: { name?: string; symbol?: string; decimals?: string; total_supply?: string; holders_count?: string } | null;
};

type ExplorerToken = {
  name?: string;
  symbol?: string;
  decimals?: string;
  total_supply?: string;
  holders_count?: string;
  type?: string;
};

type HolderRow = {
  address?: { hash?: string; is_contract?: boolean; name?: string | null };
  value?: string;
};

type ContractInfo = {
  is_verified?: boolean;
  name?: string;
  abi?: { type?: string; name?: string }[];
  implementations?: { address_hash?: string }[];
  proxy_type?: string | null;
};

export type ScanResult = {
  network: NetworkId;
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  holdersCount: number | null;
  score: number;
  categories: ReturnType<typeof scoreToken>["categories"];
  flags: Flag[];
  verifiedSource: boolean;
  inkproofLaunched: boolean;
  trueinkLaunched: boolean;
  zeroBundleFlags: boolean;
  deployer: string | null;
  deployerAgeDays: number | null;
  deployerTxCount: number | null;
  owner: string | null;
  renounced: boolean;
  proxy: boolean;
  implementation: string | null;
  topHolders: { address: string; share: number; contract: boolean; ageDays: number | null }[];
  earlyTransfers: { block: number; from: string; to: string; amount: string; tx: string }[];
  sources: string[];
  scannedAt: string;
  explorer: string;
  notes: string[];
};

function selectorHits(bytecode: string): string[] {
  const code = bytecode.toLowerCase();
  const hits: string[] = [];
  for (const [id, sels] of Object.entries(SELECTORS)) {
    if (sels.some((sel) => code.includes(sel))) hits.push(id);
  }
  return hits;
}

function abiHits(abi: { type?: string; name?: string }[] | undefined): string[] {
  if (!abi) return [];
  const hits = new Set<string>();
  for (const item of abi) {
    if (item.type !== "function" || !item.name) continue;
    for (const pattern of ABI_PATTERNS) {
      if (pattern.re.test(item.name)) hits.add(pattern.id);
    }
  }
  return [...hits];
}

async function ethCall(network: NetworkId, to: string, data: string): Promise<string | null> {
  try {
    return await rpc<string>(network, "eth_call", [{ to, data }, "latest"]);
  } catch {
    return null;
  }
}

async function storageAddress(network: NetworkId, address: string, slot: string): Promise<string | null> {
  try {
    const word = await rpc<string>(network, "eth_getStorageAt", [address, slot, "latest"]);
    const decoded = decodeAddress(word);
    if (!decoded || decoded === ZERO) return null;
    return decoded;
  } catch {
    return null;
  }
}

async function firstActiveBlock(network: NetworkId, address: string, latest: number): Promise<number | null> {
  const activeAt = async (block: number) => {
    const tag = "0x" + block.toString(16);
    const [nonce, balance] = await Promise.all([
      rpc<string>(network, "eth_getTransactionCount", [address, tag]),
      rpc<string>(network, "eth_getBalance", [address, tag]),
    ]);
    return hexToBigInt(nonce) > 0n || hexToBigInt(balance) > 0n;
  };
  try {
    if (!(await activeAt(latest))) return null;
    let lo = 0;
    let hi = latest;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (await activeAt(mid)) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  } catch {
    return null;
  }
}

async function blockTimestamp(network: NetworkId, block: number): Promise<number | null> {
  try {
    const row = await rpc<{ timestamp?: string }>(network, "eth_getBlockByNumber", ["0x" + block.toString(16), false]);
    return row?.timestamp ? Number(hexToBigInt(row.timestamp)) : null;
  } catch {
    return null;
  }
}

function ageDays(ts: number | null, now: number): number | null {
  if (!ts) return null;
  return Math.max(0, Math.floor((now - ts) / 86400));
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

export async function scanToken(network: NetworkId, address: string, opts?: { fresh?: boolean }): Promise<ScanResult> {
  if (!opts?.fresh) {
    const cached = await sql<{ payload: ScanResult; scanned_at: string }>(
      "select payload, scanned_at from scans where network = $1 and address = $2 and scanned_at > now() - interval '10 minutes'",
      [network, address],
    );
    if (cached[0]?.payload) return cached[0].payload;
  }

  const notes: string[] = [];
  const sources = ["Ink JSON-RPC"];
  const code = await rpc<string>(network, "eth_getCode", [address, "latest"]);
  if (!code || code === "0x") {
    throw new Error("No contract bytecode at this address on the selected Ink network.");
  }

  const latestHex = await rpc<string>(network, "eth_blockNumber", []);
  const latest = Number(hexToBigInt(latestHex));
  const now = Math.floor(Date.now() / 1000);

  const [nameHex, symbolHex, decimalsHex, supplyHex, ownerHex] = await Promise.all([
    ethCall(network, address, "0x06fdde03"),
    ethCall(network, address, "0x95d89b41"),
    ethCall(network, address, "0x313ce567"),
    ethCall(network, address, "0x18160ddd"),
    ethCall(network, address, "0x8da5cb5b"),
  ]);

  const [tokenInfo, addressInfo, contractInfo] = await Promise.all([
    explorerGetOptional<ExplorerToken>(network, `/api/v2/tokens/${address}`),
    explorerGetOptional<ExplorerAddress>(network, `/api/v2/addresses/${address}`),
    explorerGetOptional<ContractInfo>(network, `/api/v2/smart-contracts/${address}`),
  ]);
  if (tokenInfo || addressInfo || contractInfo) sources.push("Blockscout API v2");
  else notes.push("Blockscout did not return JSON for this scan. On-chain RPC data was used.");

  const implementation =
    addressInfo?.implementations?.[0]?.address_hash?.toLowerCase() ||
    (await storageAddress(network, address, IMPL_SLOT));
  const proxyAdmin = await storageAddress(network, address, ADMIN_SLOT);
  const isProxy = Boolean(addressInfo?.proxy_type || implementation);

  let implContract: ContractInfo | null = null;
  if (implementation) {
    implContract = await explorerGetOptional<ContractInfo>(network, `/api/v2/smart-contracts/${implementation}`);
  }

  const verified = Boolean(contractInfo?.is_verified || addressInfo?.is_verified);
  const dangerous = new Set<string>([
    ...abiHits(contractInfo?.abi),
    ...abiHits(implContract?.abi),
    ...selectorHits(code),
  ]);
  if (implementation) {
    try {
      const implCode = await rpc<string>(network, "eth_getCode", [implementation, "latest"]);
      for (const hit of selectorHits(implCode || "0x")) dangerous.add(hit);
    } catch {
      notes.push("Implementation bytecode could not be read.");
    }
  }

  const name = tokenInfo?.name || decodeString(nameHex) || addressInfo?.token?.name || "Unknown token";
  const symbol = tokenInfo?.symbol || decodeString(symbolHex) || addressInfo?.token?.symbol || "???";
  const decimals = Number(tokenInfo?.decimals ?? (decimalsHex ? Number(hexToBigInt(decimalsHex)) : 18));
  const totalSupply = tokenInfo?.total_supply || (supplyHex ? hexToBigInt(supplyHex).toString() : "0");
  const holdersCount = tokenInfo?.holders_count ? Number(tokenInfo.holders_count) : null;

  let deployer = addressInfo?.creator_address_hash?.toLowerCase() || null;
  let creationBlock: number | null = null;
  if (addressInfo?.creation_transaction_hash) {
    const tx = await explorerGetOptional<{ block_number?: number; block?: number }>(
      network,
      `/api/v2/transactions/${addressInfo.creation_transaction_hash}`,
    );
    creationBlock = tx?.block_number ?? tx?.block ?? null;
  }
  if (!deployer && addressInfo?.creation_transaction_hash) {
    try {
      const tx = await rpc<{ from?: string; blockNumber?: string }>(network, "eth_getTransactionByHash", [
        addressInfo.creation_transaction_hash,
      ]);
      deployer = tx?.from?.toLowerCase() || null;
      if (tx?.blockNumber) creationBlock = Number(hexToBigInt(tx.blockNumber));
    } catch {
      /* ignore */
    }
  }

  let deployerAgeDays: number | null = null;
  let deployerTxCount: number | null = null;
  let priorContracts: number | null = null;
  if (deployer) {
    const counters = await explorerGetOptional<{ transactions_count?: string }>(
      network,
      `/api/v2/addresses/${deployer}/counters`,
    );
    if (counters?.transactions_count) deployerTxCount = Number(counters.transactions_count);
    const created = await explorerGetOptional<{ items?: { hash?: string }[] }>(
      network,
      `/api/v2/addresses/${deployer}/transactions`,
    );
    if (created?.items) {
      priorContracts = created.items.filter((item) => (item as { created_contract?: { hash?: string } }).created_contract?.hash).length;
    }
    const first = await firstActiveBlock(network, deployer, latest);
    if (first != null) deployerAgeDays = ageDays(await blockTimestamp(network, first), now);
    if (deployerTxCount == null) {
      try {
        deployerTxCount = Number(hexToBigInt(await rpc<string>(network, "eth_getTransactionCount", [deployer, "latest"])));
      } catch {
        /* ignore */
      }
    }
  }

  const holdersPage = await explorerGetOptional<{ items?: HolderRow[] }>(network, `/api/v2/tokens/${address}/holders`);
  const supply = BigInt(totalSupply || "0");
  const top = (holdersPage?.items ?? []).slice(0, 10);
  const topHolders = await mapPool(top, 4, async (row) => {
    const holder = row.address?.hash?.toLowerCase() || ZERO;
    const value = BigInt(row.value || "0");
    const share = supply > 0n ? Number((value * 10000n) / supply) / 10000 : 0;
    let age: number | null = null;
    if (!row.address?.is_contract && holder !== ZERO && holder !== DEAD) {
      const first = await firstActiveBlock(network, holder, latest);
      if (first != null) age = ageDays(await blockTimestamp(network, first), now);
    }
    return { address: holder, share, contract: Boolean(row.address?.is_contract), ageDays: age, name: row.address?.name || null };
  });
  const top10Share = topHolders.length ? topHolders.reduce((sum, h) => sum + h.share, 0) : null;
  const aged = topHolders.filter((h) => !h.contract && h.address !== ZERO && h.address !== DEAD);
  const youngTopHolderShare = aged.length ? aged.filter((h) => h.ageDays != null && h.ageDays < 7).length / aged.length : null;

  const earlyTransfers: ScanResult["earlyTransfers"] = [];
  let tapeAvailable = false;
  if (creationBlock != null) {
    const end = Math.min(latest, creationBlock + 2400);
    for (let from = creationBlock; from <= end && earlyTransfers.length < 40; from += 800) {
      const to = Math.min(end, from + 799);
      try {
        const logs = await rpc<
          { blockNumber: string; transactionHash: string; topics: string[]; data: string }[]
        >(network, "eth_getLogs", [
          {
            fromBlock: "0x" + from.toString(16),
            toBlock: "0x" + to.toString(16),
            address,
            topics: [TRANSFER],
          },
        ]);
        tapeAvailable = true;
        for (const log of logs) {
          if (earlyTransfers.length >= 40) break;
          earlyTransfers.push({
            block: Number(hexToBigInt(log.blockNumber)),
            from: decodeAddress(log.topics[1]) || ZERO,
            to: decodeAddress(log.topics[2]) || ZERO,
            amount: hexToBigInt(log.data).toString(),
            tx: log.transactionHash,
          });
        }
      } catch {
        notes.push("A log window failed while reading the launch tape.");
        break;
      }
    }
  } else {
    notes.push("Creation block was unavailable, so the launch tape was not reconstructed.");
  }

  const recipientsByBlock = new Map<number, Set<string>>();
  const amountGroups = new Map<string, Set<string>>();
  for (const row of earlyTransfers) {
    if (row.from === ZERO) continue;
    if (!recipientsByBlock.has(row.block)) recipientsByBlock.set(row.block, new Set());
    recipientsByBlock.get(row.block)!.add(row.to);
    if (!amountGroups.has(row.amount)) amountGroups.set(row.amount, new Set());
    amountGroups.get(row.amount)!.add(row.to);
  }
  const sameBlockClusters = [...recipientsByBlock.values()].filter((set) => set.size >= 3).length;
  const identicalAmountClusters = [...amountGroups.values()].filter((set) => set.size >= 3).length;

  const earlyBuyers = [...new Set(earlyTransfers.filter((row) => row.from !== ZERO).map((row) => row.to))].slice(0, 8);
  const funders = new Map<string, number>();
  await mapPool(earlyBuyers, 3, async (buyer) => {
    const page = await explorerGetOptional<{ items?: { from?: { hash?: string }; to?: { hash?: string }; value?: string }[] }>(
      network,
      `/api/v2/addresses/${buyer}/transactions`,
    );
    const incoming = (page?.items ?? []).find(
      (tx) => tx.to?.hash?.toLowerCase() === buyer && tx.value && tx.value !== "0" && tx.from?.hash,
    );
    const funder = incoming?.from?.hash?.toLowerCase();
    if (funder && funder !== buyer) funders.set(funder, (funders.get(funder) || 0) + 1);
    return null;
  });
  const sharedFunderGroups = [...funders.values()].filter((count) => count >= 2).length;

  const owner = decodeAddress(ownerHex);
  const renounced = owner === ZERO || owner === DEAD;
  const lockDetected = topHolders.some((h) => {
    const label = (top.find((row) => row.address?.hash?.toLowerCase() === h.address)?.address?.name || "").toLowerCase();
    return h.address === DEAD || h.address === ZERO || label.includes("lock") || label.includes("burn");
  });

  const scored = scoreToken({
    verified,
    isProxy,
    implementationVerified: implementation ? Boolean(implContract?.is_verified) : null,
    dangerous: [...dangerous],
    deployerKnown: Boolean(deployer),
    deployerAgeDays,
    deployerTxCount,
    priorContracts,
    tapeAvailable,
    sameBlockClusters,
    identicalAmountClusters,
    sharedFunderGroups,
    top10Share,
    youngTopHolderShare,
    owner,
    renounced,
    lockDetected,
  });

  if (proxyAdmin) {
    scored.flags.push({
      id: "proxy-admin",
      severity: "warn",
      title: "Proxy admin present",
      detail: `Admin slot resolves to ${proxyAdmin}.`,
    });
  }

  const launch = await sql<{ address: string }>("select address from launches where network = $1 and address = $2", [
    network,
    address,
  ]);
  let trueinkLaunched = launch.length > 0;
  if (!trueinkLaunched) {
    const tag = decodeString(await ethCall(network, address, "0x305ae75d"));
    if (tag === "TrueInkToken/1" || tag === "InkProofToken/1") trueinkLaunched = true;
  }
  const inkproofLaunched = trueinkLaunched;

  const zeroBundleFlags = tapeAvailable && sameBlockClusters === 0 && identicalAmountClusters === 0 && sharedFunderGroups === 0;
  const result: ScanResult = {
    network,
    address,
    name,
    symbol,
    decimals: Number.isFinite(decimals) ? decimals : 18,
    totalSupply,
    holdersCount,
    score: scored.score,
    categories: scored.categories,
    flags: scored.flags,
    verifiedSource: verified,
    inkproofLaunched,
    trueinkLaunched,
    zeroBundleFlags,
    deployer,
    deployerAgeDays,
    deployerTxCount,
    owner,
    renounced,
    proxy: isProxy,
    implementation,
    topHolders: topHolders.map(({ name: _n, ...rest }) => rest),
    earlyTransfers,
    sources,
    scannedAt: new Date().toISOString(),
    explorer: `${NETWORKS[network].explorer}/token/${address}`,
    notes,
  };

  await sql(
    `insert into scans (network, address, name, symbol, score, inkproof_launched, verified_source, zero_bundle_flags, wallet_age_days, payload, scanned_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb, now())
     on conflict (network, address) do update set
       name = excluded.name,
       symbol = excluded.symbol,
       score = excluded.score,
       inkproof_launched = excluded.inkproof_launched,
       verified_source = excluded.verified_source,
       zero_bundle_flags = excluded.zero_bundle_flags,
       wallet_age_days = excluded.wallet_age_days,
       payload = excluded.payload,
       scanned_at = now()`,
    [
      network,
      address,
      name,
      symbol,
      result.score,
      trueinkLaunched,
      verified,
      zeroBundleFlags,
      deployerAgeDays,
      JSON.stringify(result),
    ],
  );

  return result;
}

