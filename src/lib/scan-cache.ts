import type { NetworkId } from "./chains";
import { sql } from "./db";
import { scanToken, type ScanResult } from "./scan";

type CacheEntry = { at: number; scan: ScanResult | null; error: string | null };

const TTL_MS = 90_000;
const cache = globalThis as unknown as { trueinkScanCache?: Map<string, CacheEntry> };

function store(): Map<string, CacheEntry> {
  cache.trueinkScanCache ??= new Map();
  return cache.trueinkScanCache;
}

export async function readStoredScan(network: NetworkId, address: string): Promise<ScanResult | null> {
  try {
    const rows = await sql<{ payload: ScanResult }>(
      "select payload from scans where network = $1 and address = $2",
      [network, address],
    );
    return rows[0]?.payload?.score != null ? rows[0].payload : null;
  } catch {
    return null;
  }
}

export async function loadLiveScan(
  network: NetworkId,
  address: string,
): Promise<{ scan: ScanResult | null; stored: boolean; error: string | null }> {
  const key = `${network}:${address}`;
  const hit = store().get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return { scan: hit.scan, stored: false, error: hit.error };
  }
  try {
    const scan = await scanToken(network, address);
    store().set(key, { at: Date.now(), scan, error: null });
    return { scan, stored: false, error: null };
  } catch (error) {
    const stored = await readStoredScan(network, address);
    const message = error instanceof Error ? error.message : "Scan unavailable";
    store().set(key, { at: Date.now(), scan: stored, error: stored ? null : message });
    return { scan: stored, stored: Boolean(stored), error: stored ? null : message };
  }
}
