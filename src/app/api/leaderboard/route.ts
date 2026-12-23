import { NextResponse } from "next/server";
import { parseNetwork } from "@/lib/chains";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const network = url.searchParams.get("network");
  const launched = url.searchParams.get("launched") === "1";
  const verified = url.searchParams.get("verified") === "1";
  const clean = url.searchParams.get("clean") === "1";
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || "25") || 25));

  const where: string[] = [];
  const params: unknown[] = [];
  if (network === "mainnet" || network === "sepolia") {
    params.push(parseNetwork(network));
    where.push(`network = $${params.length}`);
  }
  if (launched) where.push("inkproof_launched = true");
  if (verified) where.push("verified_source = true");
  if (clean) where.push("zero_bundle_flags = true");
  params.push(limit);

  const rows = await sql<{
    network: string;
    address: string;
    name: string | null;
    symbol: string | null;
    score: number;
    inkproof_launched: boolean;
    verified_source: boolean;
    zero_bundle_flags: boolean;
    wallet_age_days: number | null;
    scanned_at: string;
  }>(
    `select network, address, name, symbol, score, inkproof_launched, verified_source, zero_bundle_flags, wallet_age_days, scanned_at
     from scans
     ${where.length ? "where " + where.join(" and ") : ""}
     order by score desc, wallet_age_days desc nulls last, scanned_at desc
     limit $${params.length}`,
    params,
  );
  return NextResponse.json({
    items: rows.map((row) => ({
      network: row.network,
      address: row.address,
      name: row.name,
      symbol: row.symbol,
      score: row.score,
      trueink_launched: row.inkproof_launched,
      verified_source: row.verified_source,
      zero_bundle_flags: row.zero_bundle_flags,
      wallet_age_days: row.wallet_age_days,
      scanned_at: row.scanned_at,
    })),
  });
}
