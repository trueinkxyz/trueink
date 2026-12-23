import { NextResponse } from "next/server";
import { allow, clientKey } from "@/lib/limit";
import { loadNewOnInk } from "@/lib/radar";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!allow(`radar:${clientKey(request)}`, 30, 60_000)) {
    return NextResponse.json({ ok: false, items: [], error: "Rate limited" }, { status: 429 });
  }
  const radar = await loadNewOnInk();
  if (!radar.ok) {
    return NextResponse.json(radar, { status: 503, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.json(radar, {
    headers: { "cache-control": "public, max-age=60, stale-while-revalidate=60" },
  });
}
