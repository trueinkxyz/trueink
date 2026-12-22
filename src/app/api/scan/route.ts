import { NextResponse } from "next/server";
import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";
import { scanToken } from "@/lib/scan";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!allow(`scan:${clientKey(request)}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many scans. Wait a minute and try again." }, { status: 429 });
  }
  let body: { address?: string; network?: string; fresh?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body with an address." }, { status: 400 });
  }
  const address = normalizeAddress(body.address);
  if (!address) return NextResponse.json({ error: "Enter a 20-byte token address." }, { status: 400 });
  const network = parseNetwork(body.network);
  try {
    const result = await scanToken(network, address, { fresh: Boolean(body.fresh) });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scan failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
