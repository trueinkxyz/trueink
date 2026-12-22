import { NETWORKS, type NetworkId } from "./chains";

const ALLOWED_METHODS = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_getCode",
  "eth_call",
  "eth_getLogs",
  "eth_getTransactionByHash",
  "eth_getBlockByNumber",
  "eth_getTransactionCount",
  "eth_getBalance",
  "eth_getStorageAt",
]);

type RpcResult = { result?: unknown; error?: { message?: string } };

export async function rpc<T>(network: NetworkId, method: string, params: unknown[]): Promise<T> {
  if (!ALLOWED_METHODS.has(method)) throw new Error("RPC method is not allowed");
  const url = NETWORKS[network].rpcUrl;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const body = (await response.json()) as RpcResult;
  if (body.error) throw new Error(body.error.message || "RPC error");
  return body.result as T;
}

export async function rpcBatch(
  network: NetworkId,
  calls: { method: string; params: unknown[] }[],
): Promise<unknown[]> {
  for (const call of calls) {
    if (!ALLOWED_METHODS.has(call.method)) throw new Error("RPC method is not allowed");
  }
  const url = NETWORKS[network].rpcUrl;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(calls.map((call, i) => ({ jsonrpc: "2.0", id: i + 1, method: call.method, params: call.params }))),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const body = (await response.json()) as Array<RpcResult & { id: number }>;
  if (!Array.isArray(body)) throw new Error("RPC batch failed");
  const byId = new Map(body.map((row) => [row.id, row]));
  return calls.map((_, i) => {
    const row = byId.get(i + 1);
    if (!row || row.error) throw new Error(row?.error?.message || "RPC batch item failed");
    return row.result;
  });
}

export function hexToBigInt(value: string | null | undefined): bigint {
  if (!value || value === "0x") return 0n;
  return BigInt(value);
}

export function decodeAddress(word: string | null | undefined): string | null {
  if (!word || word === "0x") return null;
  const hex = word.replace(/^0x/, "").padStart(64, "0");
  return ("0x" + hex.slice(24)).toLowerCase();
}

export function decodeString(data: string | null | undefined): string | null {
  if (!data || data === "0x") return null;
  try {
    const hex = data.slice(2);
    if (hex.length < 128) {
      const raw = Buffer.from(hex.replace(/00+$/, ""), "hex").toString("utf8").replace(/\0/g, "");
      return raw || null;
    }
    const len = Number(BigInt("0x" + hex.slice(64, 128)));
    if (!Number.isFinite(len) || len <= 0 || len > 256) return null;
    return Buffer.from(hex.slice(128, 128 + len * 2), "hex").toString("utf8");
  } catch {
    return null;
  }
}
