import { NETWORKS, type NetworkId } from "./chains";

const cookies = new Map<string, { value: string; at: number }>();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sessionCookie(network: NetworkId, force = false): Promise<string> {
  const host = NETWORKS[network].explorer;
  const cached = cookies.get(host);
  if (!force && cached && Date.now() - cached.at < 20 * 60_000) return cached.value;
  const response = await fetch(host + "/", {
    headers: {
      accept: "text/html",
      "user-agent": "TrueInk/1.0 (+https://trueink.xyz)",
    },
    signal: AbortSignal.timeout(12_000),
    redirect: "manual",
  });
  const parts = response.headers.getSetCookie?.() ?? [];
  const value = parts.map((part) => part.split(";")[0]).filter(Boolean).join("; ");
  cookies.set(host, { value, at: Date.now() });
  return value;
}

export class ExplorerError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function explorerGet<T>(network: NetworkId, path: string): Promise<T> {
  if (!path.startsWith("/api/v2/")) throw new Error("Explorer path rejected");
  if (path.includes("://") || path.includes("..")) throw new Error("Explorer path rejected");
  const base = NETWORKS[network].explorer;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const cookie = await sessionCookie(network, attempt > 0);
    const response = await fetch(base + path, {
      headers: {
        accept: "application/json",
        cookie,
        referer: base + "/",
        "user-agent": "TrueInk/1.0 (+https://trueink.xyz)",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 429) {
      const retry = Number(response.headers.get("retry-after") || "1");
      await sleep(Math.min(4000, Math.max(400, retry * 1000)));
      lastError = new ExplorerError("Explorer rate limited", 429);
      continue;
    }
    const type = response.headers.get("content-type") || "";
    if (response.status === 403 || !type.includes("json")) {
      lastError = new ExplorerError("Explorer challenge", response.status);
      await sleep(300);
      continue;
    }
    if (response.status === 404) throw new ExplorerError("Not found", 404);
    if (!response.ok) {
      lastError = new ExplorerError(`Explorer HTTP ${response.status}`, response.status);
      await sleep(250);
      continue;
    }
    return (await response.json()) as T;
  }
  throw lastError ?? new ExplorerError("Explorer unavailable", 502);
}

export async function explorerGetOptional<T>(network: NetworkId, path: string): Promise<T | null> {
  try {
    return await explorerGet<T>(network, path);
  } catch (error) {
    if (error instanceof ExplorerError && error.status === 404) return null;
    return null;
  }
}
