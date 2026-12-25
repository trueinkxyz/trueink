import { createHmac, timingSafeEqual } from "node:crypto";

export const TELEGRAM_WEBHOOK_LABEL = "trueink-tg-webhook-v1";
export const TELEGRAM_WEBHOOK_URL = "https://trueink.xyz/api/telegram";

export function deriveWebhookSecret(token) {
  return createHmac("sha256", token).update(TELEGRAM_WEBHOOK_LABEL).digest("hex");
}

export function readTelegramEnv(env = process.env) {
  const token = env.TRUEINK_TG_BOT_TOKEN?.trim() ?? "";
  if (!token) return null;
  const explicit = env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  return { token, secret: explicit || deriveWebhookSecret(token) };
}

export function secretsMatch(provided, expected) {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}

export function plainText(value, max = 160) {
  return String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>&*`[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function welcomeMessage() {
  return [
    "TrueInk scores Ink Mainnet ERC-20 tokens from live evidence.",
    "Paste a contract address that starts with 0x to get the live score, risk label, top deduction, and report URL https://trueink.xyz/token/<address>.",
    "Evidence summary, not financial advice. Not affiliated with Kraken.",
  ].join("\n");
}

export function addressPrompt() {
  return "Paste an Ink ERC-20 contract address.";
}

export function commandOf(text) {
  const match = String(text ?? "").trim().match(/^\/(start|help)(?:@[A-Za-z0-9_]+)?(?:\s|$)/i);
  if (!match) return null;
  return match[1].toLowerCase();
}

export function extractAddress(text) {
  const match = String(text ?? "").match(/0x[a-fA-F0-9]{40}/);
  if (!match) return null;
  return match[0].toLowerCase();
}

export function riskLabel(score) {
  if (score >= 80) return "Lower observed risk";
  if (score >= 50) return "Caution";
  return "High observed risk";
}

export function formatScoreReply(scan, top) {
  const symbol = plainText(scan.symbol || "TOKEN", 32) || "TOKEN";
  const name = plainText(scan.name || symbol, 64) || symbol;
  const deduction = top
    ? `Top deduction: ${top.delta} ${plainText(top.explanation, 180)}`
    : "No points were deducted on this scan.";
  return [
    `${symbol} · ${name}`,
    `${scan.score}/100 · ${riskLabel(scan.score)}`,
    deduction,
    `https://trueink.xyz/token/${scan.address}`,
  ].join("\n");
}

async function telegramApi(token, method, body, fetchImpl) {
  const response = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12_000),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload?.ok) throw new Error("Telegram API request failed");
  return payload.result;
}

export async function registerTelegramWebhook({ token, secret, fetchImpl = fetch }) {
  const me = await telegramApi(token, "getMe", undefined, fetchImpl);
  await telegramApi(
    token,
    "setWebhook",
    {
      url: TELEGRAM_WEBHOOK_URL,
      secret_token: secret,
      allowed_updates: ["message"],
    },
    fetchImpl,
  );
  const info = await telegramApi(token, "getWebhookInfo", undefined, fetchImpl);
  return {
    username: typeof me?.username === "string" ? me.username : "",
    id: me?.id ?? null,
    url: typeof info?.url === "string" ? info.url : "",
    pending_update_count: Number(info?.pending_update_count ?? 0),
    last_error_message: info?.last_error_message ? String(info.last_error_message) : null,
  };
}

export async function handleTelegramUpdate(input) {
  const configured = readTelegramEnv(input.env);
  if (!configured) {
    return { status: 503, body: { ok: false, error: "Telegram webhook not configured" } };
  }
  if (!secretsMatch(input.headerSecret, configured.secret)) {
    return { status: 401, body: { ok: false, error: "Unauthorized" } };
  }

  const update = input.body ?? {};
  const chatId = update.message?.chat?.id;
  if (chatId == null) return { status: 200, body: { ok: true } };

  const text = typeof update.message?.text === "string" ? update.message.text : "";
  if (commandOf(text)) {
    await input.send(chatId, welcomeMessage());
    return { status: 200, body: { ok: true } };
  }

  const address = extractAddress(text);
  if (!address) {
    await input.send(chatId, addressPrompt());
    return { status: 200, body: { ok: true } };
  }

  try {
    const scan = await input.scan(address);
    const top = input.topDeduction ? input.topDeduction(scan) : null;
    await input.send(chatId, formatScoreReply(scan, top));
  } catch (error) {
    const message = error instanceof Error ? plainText(error.message, 160) : "Scan unavailable";
    await input.send(chatId, `TrueInk could not score ${address}. ${message}`);
  }
  return { status: 200, body: { ok: true } };
}
