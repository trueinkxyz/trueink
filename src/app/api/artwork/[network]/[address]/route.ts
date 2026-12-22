import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ network: string; address: string }> }) {
  const params = await context.params;
  const address = normalizeAddress(params.address);
  const network = parseNetwork(params.network);
  if (!address) return new Response("Not found", { status: 404 });
  const rows = await sql<{ artwork_mime: string | null; artwork_bytes: Uint8Array | null }>(
    "select artwork_mime, artwork_bytes from launches where network = $1 and address = $2",
    [network, address],
  );
  const row = rows[0];
  if (!row?.artwork_bytes || !row.artwork_mime) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.artwork_bytes), {
    headers: {
      "content-type": row.artwork_mime,
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
