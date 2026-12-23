import { explorerGet } from "./blockscout";
import { normalizeAddress } from "./chains";

export type RadarItem = {
  address: string;
  name: string;
  symbol: string;
  holdersCount: number | null;
  source: "recently-verified" | "recently-active";
  seenAt: string | null;
};

export type RadarResult =
  | { ok: true; items: RadarItem[]; fetchedAt: string }
  | { ok: false; items: []; error: string; fetchedAt: string };

type TokenRow = {
  address_hash?: string;
  name?: string | null;
  symbol?: string | null;
  holders_count?: string | number | null;
  type?: string | null;
};

type VerifiedRow = {
  verified_at?: string | null;
  address?: {
    hash?: string;
    name?: string | null;
    token?: TokenRow | null;
  } | null;
};

type TransferRow = {
  timestamp?: string | null;
  token?: TokenRow | null;
};

const CACHE_MS = 90_000;
const cache = globalThis as unknown as { trueinkRadar?: { at: number; value: RadarResult } };

function holders(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asItem(token: TokenRow | null | undefined, source: RadarItem["source"], seenAt: string | null): RadarItem | null {
  const address = normalizeAddress(token?.address_hash);
  if (!address) return null;
  if (token?.type && token.type !== "ERC-20") return null;
  return {
    address,
    name: (token?.name || "").trim() || "Unnamed token",
    symbol: (token?.symbol || "").trim() || "TOKEN",
    holdersCount: holders(token?.holders_count),
    source,
    seenAt,
  };
}

async function tokenFor(address: string): Promise<TokenRow | null> {
  try {
    return await explorerGet<TokenRow>("mainnet", `/api/v2/tokens/${address}`);
  } catch {
    return null;
  }
}

export async function loadNewOnInk(): Promise<RadarResult> {
  const cached = cache.trueinkRadar;
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;

  const fetchedAt = new Date().toISOString();
  const items: RadarItem[] = [];
  const seen = new Set<string>();
  let explorerOk = false;
  let lastError = "Ink explorer is unreachable.";

  try {
    const verified = await explorerGet<{ items?: VerifiedRow[] }>("mainnet", "/api/v2/smart-contracts");
    explorerOk = true;
    const candidates = (verified.items ?? []).slice(0, 16);
    for (const row of candidates) {
      const address = normalizeAddress(row.address?.hash);
      if (!address || seen.has(address)) continue;
      const embedded = asItem(row.address?.token ?? null, "recently-verified", row.verified_at ?? null);
      const token = embedded ?? asItem(await tokenFor(address), "recently-verified", row.verified_at ?? null);
      if (!token) continue;
      seen.add(token.address);
      items.push(token);
      if (items.length >= 8) break;
    }
  } catch (error) {
    lastError = error instanceof Error ? error.message : lastError;
  }

  try {
    const transfers = await explorerGet<{ items?: TransferRow[] }>("mainnet", "/api/v2/token-transfers?type=ERC-20");
    explorerOk = true;
    for (const row of transfers.items ?? []) {
      const token = asItem(row.token, "recently-active", row.timestamp ?? null);
      if (!token || seen.has(token.address)) continue;
      seen.add(token.address);
      items.push(token);
      if (items.length >= 12) break;
    }
  } catch (error) {
    lastError = error instanceof Error ? error.message : lastError;
  }

  const value: RadarResult = explorerOk
    ? { ok: true, items, fetchedAt }
    : { ok: false, items: [], error: lastError, fetchedAt };
  cache.trueinkRadar = { at: Date.now(), value };
  return value;
}
