import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { normalizeAddress } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";
import { deductionsFromScan, riskLabel } from "@/lib/report-view";
import { scanToken } from "@/lib/scan";

export const dynamic = "force-dynamic";

function configured(): { token: string; secret: string } | null {
  const token = process.env.TRUEINK_TG_BOT_TOKEN?.trim() ?? "";
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  if (!token || !secret) return null;
  return { token, secret };
}

function secretsMatch(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}

function extractAddress(text: string): string | null {
  const match = text.match(/0x[a-fA-F0-9]{40}/);
  return match ? normalizeAddress(match[0]) : null;
}

async function sendMessage(token: string, chatId: number | string, text: string) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: false }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Telegram sendMessage failed");
}

export async function POST(request: Request) {
  const env = configured();
  if (!env) {
    return NextResponse.json({ ok: false, error: "Telegram webhook not configured" }, { status: 503 });
  }
  if (!allow(`telegram:${clientKey(request)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }
  const provided = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!secretsMatch(provided, env.secret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let update: { message?: { chat?: { id?: number }; text?: string } };
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const chatId = update.message?.chat?.id;
  const text = typeof update.message?.text === "string" ? update.message.text : "";
  if (chatId == null) return NextResponse.json({ ok: true });

  const address = extractAddress(text);
  if (!address) {
    await sendMessage(env.token, chatId, "Paste an Ink token address (0x followed by 40 hex characters).");
    return NextResponse.json({ ok: true });
  }

  try {
    const scan = await scanToken("mainnet", address);
    const risk = riskLabel(scan.score);
    const top = deductionsFromScan(scan)[0];
    const lines = [
      `${scan.symbol} · ${scan.name}`,
      `${scan.score}/100 · ${risk.label}`,
      top ? `Top deduction: ${top.delta} ${top.explanation}` : "No points were deducted on this scan.",
      `https://trueink.xyz/token/${scan.address}`,
    ];
    await sendMessage(env.token, chatId, lines.join("\n"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scan unavailable";
    await sendMessage(env.token, chatId, `TrueInk could not score ${address}. ${message}`);
  }
  return NextResponse.json({ ok: true });
}
