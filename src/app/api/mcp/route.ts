import { NextResponse } from "next/server";
import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";
import { scanToken } from "@/lib/scan";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type RpcReq = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

function ok(id: RpcReq["id"], result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result });
}

function fail(id: RpcReq["id"], code: number, message: string, status = 200) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });
}

const TOOLS = [
  {
    name: "trueink_score_token",
    description: "Score an Ink ERC-20 token from live Blockscout and Ink RPC data. Returns a 0-100 Builder Score and flags.",
    inputSchema: {
      type: "object",
      properties: {
        address: { type: "string", description: "Token contract address" },
        network: { type: "string", enum: ["mainnet", "sepolia"], description: "Ink network. Defaults to mainnet." },
      },
      required: ["address"],
    },
  },
  {
    name: "trueink_leaderboard",
    description: "Read the TrueInk leaderboard of previously scanned tokens and launches.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number", description: "Maximum rows, 1-50. Defaults to 10." },
        network: { type: "string", enum: ["mainnet", "sepolia"] },
      },
    },
  },
];

type LeaderboardRow = {
  network: string;
  address: string;
  name: string | null;
  symbol: string | null;
  score: number;
  inkproof_launched: boolean;
  verified_source: boolean;
  zero_bundle_flags: boolean;
  wallet_age_days: number | null;
};

function publicLeaderboardRow(row: LeaderboardRow) {
  return {
    network: row.network,
    address: row.address,
    name: row.name,
    symbol: row.symbol,
    score: row.score,
    trueink_launched: row.inkproof_launched,
    verified_source: row.verified_source,
    zero_bundle_flags: row.zero_bundle_flags,
    wallet_age_days: row.wallet_age_days,
  };
}

export async function GET() {
  return NextResponse.json({
    name: "trueink",
    transport: "JSON-RPC 2.0 over HTTP POST",
    endpoint: "/api/mcp",
    tools: TOOLS.map((tool) => tool.name),
  });
}

export async function POST(request: Request) {
  if (!allow(`mcp:${clientKey(request)}`, 30, 60_000)) {
    return fail(null, -32000, "Rate limited", 429);
  }
  let body: RpcReq;
  try {
    body = await request.json();
  } catch {
    return fail(null, -32700, "Parse error");
  }
  if (body.jsonrpc !== "2.0" || typeof body.method !== "string") return fail(body.id, -32600, "Invalid Request");

  if (body.method === "initialize") {
    return ok(body.id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "trueink", version: "1.0.0" },
    });
  }
  if (body.method === "notifications/initialized" || body.method === "ping") {
    return ok(body.id, {});
  }
  if (body.method === "tools/list") return ok(body.id, { tools: TOOLS });
  if (body.method !== "tools/call") return fail(body.id, -32601, "Method not found");

  const name = typeof body.params?.name === "string" ? body.params.name : "";
  const args = (body.params?.arguments ?? {}) as Record<string, unknown>;

  try {
    if (name === "trueink_score_token" || name === "inkproof_score_token") {
      const address = normalizeAddress(args.address);
      if (!address) return fail(body.id, -32602, "address must be a 20-byte hex address");
      const network = parseNetwork(args.network);
      const scan = await scanToken(network, address);
      return ok(body.id, {
        content: [{ type: "text", text: JSON.stringify(scan, null, 2) }],
        structuredContent: scan,
      });
    }
    if (name === "trueink_leaderboard" || name === "inkproof_leaderboard") {
      const limit = Math.min(50, Math.max(1, Number(args.limit ?? 10) || 10));
      const network = args.network === "mainnet" || args.network === "sepolia" ? args.network : null;
      const rows = network
        ? await sql<LeaderboardRow>(
            `select network, address, name, symbol, score, inkproof_launched, verified_source, zero_bundle_flags, wallet_age_days
             from scans where network = $1 order by score desc, scanned_at desc limit $2`,
            [network, limit],
          )
        : await sql<LeaderboardRow>(
            `select network, address, name, symbol, score, inkproof_launched, verified_source, zero_bundle_flags, wallet_age_days
             from scans order by score desc, scanned_at desc limit $1`,
            [limit],
          );
      const items = rows.map(publicLeaderboardRow);
      return ok(body.id, {
        content: [{ type: "text", text: JSON.stringify({ items }, null, 2) }],
        structuredContent: { items },
      });
    }
    return fail(body.id, -32602, "Unknown tool");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tool failed";
    return ok(body.id, { content: [{ type: "text", text: message }], isError: true });
  }
}
