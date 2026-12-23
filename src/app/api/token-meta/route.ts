import { NextResponse } from "next/server";
import { explorerGetOptional } from "@/lib/blockscout";
import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!allow(`token-meta:${clientKey(request)}`, 40, 60_000)) {
    return NextResponse.json({ iconUrl: null }, { status: 429 });
  }
  const url = new URL(request.url);
  const address = normalizeAddress(url.searchParams.get("address"));
  const network = parseNetwork(url.searchParams.get("network"));
  if (!address) return NextResponse.json({ iconUrl: null }, { status: 400 });
  const token = await explorerGetOptional<{ icon_url?: string | null }>(network, `/api/v2/tokens/${address}`);
  const iconUrl = typeof token?.icon_url === "string" && token.icon_url.startsWith("https://") ? token.icon_url : null;
  return NextResponse.json({ iconUrl });
}
