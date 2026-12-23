import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";
import { tokenOgImage } from "@/lib/og-card";
import { loadLiveScan } from "@/lib/scan-cache";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ address: string }> }) {
  if (!allow(`og:${clientKey(request)}`, 20, 60_000)) {
    return new Response("Too many requests", { status: 429 });
  }
  const { address: raw } = await context.params;
  const address = normalizeAddress(raw);
  if (!address) {
    return new Response("Invalid address", { status: 400 });
  }
  const network = parseNetwork(new URL(request.url).searchParams.get("network"));
  const loaded = await loadLiveScan(network, address);
  const image = tokenOgImage({
    address,
    scan: loaded.scan,
    status: loaded.scan ? "scored" : "unavailable",
    detail: loaded.error || "Live score data is unavailable for this address.",
  });
  image.headers.set("cache-control", "public, max-age=60, stale-while-revalidate=120");
  return image;
}
