import { NextResponse } from "next/server";
import { allow, clientKey } from "@/lib/limit";
import { deductionsFromScan } from "@/lib/report-view";
import { scanToken } from "@/lib/scan";
import { handleTelegramUpdate, readTelegramEnv, registerTelegramWebhook, secretsMatch } from "@/lib/telegram.mjs";

export const dynamic = "force-dynamic";

async function sendMessage(token: string, chatId: number, text: string) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: false }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Telegram sendMessage failed");
}

export async function GET(request: Request) {
  const configured = readTelegramEnv();
  if (!configured) {
    return NextResponse.json({ ok: false, error: "Telegram webhook not configured" }, { status: 503 });
  }
  if (!allow(`telegram-register:${clientKey(request)}`, 5, 60_000)) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }
  try {
    const registered = await registerTelegramWebhook({ token: configured.token, secret: configured.secret });
    const ok = registered.url === "https://trueink.xyz/api/telegram" && !registered.last_error_message;
    return NextResponse.json({ ok, bot: { username: registered.username, id: registered.id }, webhook: registered }, { status: ok ? 200 : 502 });
  } catch {
    return NextResponse.json({ ok: false, error: "Telegram webhook registration failed" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const configured = readTelegramEnv();
  if (!configured) {
    return NextResponse.json({ ok: false, error: "Telegram webhook not configured" }, { status: 503 });
  }
  if (!allow(`telegram:${clientKey(request)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }
  const headerSecret = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!secretsMatch(headerSecret, configured.secret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const result = await handleTelegramUpdate({
    headerSecret,
    body,
    scan: (address: string) => scanToken("mainnet", address),
    topDeduction: (scan: { address: string; score: number }) => deductionsFromScan(scan as Parameters<typeof deductionsFromScan>[0])[0] ?? null,
    send: (chatId: number, text: string) => sendMessage(configured.token, chatId, text),
  });
  return NextResponse.json(result.body, { status: result.status });
}
