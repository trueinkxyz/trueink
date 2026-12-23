import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { badgeSvg } from "@/lib/badge";
import { allow, clientKey } from "@/lib/limit";
import { loadLiveScan, readStoredScan } from "@/lib/scan-cache";

export const dynamic = "force-dynamic";

function svgResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=120",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ address: string }> }) {
  if (!allow(`badge:${clientKey(request)}`, 30, 60_000)) {
    return svgResponse(badgeSvg({ scan: null, state: "ratelimited" }), 429);
  }
  const { address: raw } = await context.params;
  const address = normalizeAddress(raw);
  if (!address) {
    return svgResponse(badgeSvg({ scan: null, state: "unavailable" }), 400);
  }
  const url = new URL(request.url);
  const network = parseNetwork(url.searchParams.get("network"));
  const live = url.searchParams.get("live") !== "0";
  if (!live) {
    const stored = await readStoredScan(network, address);
    return svgResponse(badgeSvg({ scan: stored, state: stored ? "scored" : "unscanned" }));
  }
  const loaded = await loadLiveScan(network, address);
  if (loaded.scan) return svgResponse(badgeSvg({ scan: loaded.scan, state: "scored" }));
  const stored = await readStoredScan(network, address);
  if (stored) return svgResponse(badgeSvg({ scan: stored, state: "scored" }));
  return svgResponse(badgeSvg({ scan: null, state: loaded.error ? "unavailable" : "unscanned" }));
}
