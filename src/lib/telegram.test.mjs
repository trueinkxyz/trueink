import assert from "node:assert/strict";
import test from "node:test";
import {
  deriveWebhookSecret,
  formatScoreReply,
  handleTelegramUpdate,
  plainText,
  registerTelegramWebhook,
  welcomeMessage,
} from "./telegram.mjs";

const TOKEN = "test-bot-token";

function scanFixture(overrides = {}) {
  return {
    address: "0x2d270e6886d130d724215a266106e6832161eaed",
    name: "USD Coin",
    symbol: "USDC",
    score: 65,
    ...overrides,
  };
}

test("unset bot token fails closed with 503", async () => {
  const result = await handleTelegramUpdate({
    env: {},
    headerSecret: "anything",
    body: { message: { chat: { id: 1 }, text: "/start" } },
    scan: async () => scanFixture(),
    send: async () => {
      throw new Error("should not send");
    },
  });
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { ok: false, error: "Telegram webhook not configured" });
});

test("wrong secret header is rejected", async () => {
  const result = await handleTelegramUpdate({
    env: { TRUEINK_TG_BOT_TOKEN: TOKEN },
    headerSecret: "wrong-secret",
    body: { message: { chat: { id: 1 }, text: "/start" } },
    scan: async () => scanFixture(),
    send: async () => {
      throw new Error("should not send");
    },
  });
  assert.equal(result.status, 401);
  assert.equal(result.body.ok, false);
});

test("derived HMAC secret is accepted", async () => {
  const sent = [];
  const result = await handleTelegramUpdate({
    env: { TRUEINK_TG_BOT_TOKEN: TOKEN },
    headerSecret: deriveWebhookSecret(TOKEN),
    body: { message: { chat: { id: 7 }, text: "/start" } },
    scan: async () => scanFixture(),
    send: async (_chatId, text) => {
      sent.push(text);
    },
  });
  assert.equal(result.status, 200);
  assert.equal(sent.length, 1);
});

test("/start replies with the welcome text", async () => {
  const sent = [];
  await handleTelegramUpdate({
    env: { TRUEINK_TG_BOT_TOKEN: TOKEN },
    headerSecret: deriveWebhookSecret(TOKEN),
    body: { message: { chat: { id: 7 }, text: "/start" } },
    scan: async () => scanFixture(),
    send: async (_chatId, text) => {
      sent.push(text);
    },
  });
  assert.equal(sent[0], welcomeMessage());
  assert.match(sent[0], /Evidence summary, not financial advice\. Not affiliated with Kraken\./);
  assert.match(sent[0], /https:\/\/trueink\.xyz\/token\/<address>/);
});

test("token names and symbols are sanitized to plain text", () => {
  assert.equal(plainText("USDC<script>*alert*</script>"), "USDCscriptalert/script");
  const reply = formatScoreReply(scanFixture({
    symbol: "USDC<script>",
    name: "USD_Coin*[x]",
  }));
  assert.equal(reply.includes("<"), false);
  assert.equal(reply.includes(">"), false);
  assert.equal(reply.includes("*"), false);
  assert.equal(reply.includes("["), false);
  assert.match(reply, /^USDCscript · USD_Coinx/);
});

test("webhook registration uses the derived secret and returns no token", async () => {
  const calls = [];
  const secret = deriveWebhookSecret(TOKEN);
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
    const method = String(url).split("/").pop();
    const result = method === "getMe"
      ? { id: 42, username: "TrueInkBot", first_name: "TrueInk" }
      : method === "getWebhookInfo"
        ? { url: "https://trueink.xyz/api/telegram", pending_update_count: 0 }
        : true;
    return {
      ok: true,
      json: async () => ({ ok: true, result }),
    };
  };
  const registered = await registerTelegramWebhook({ token: TOKEN, secret, fetchImpl });
  assert.equal(registered.username, "TrueInkBot");
  assert.equal(registered.id, 42);
  assert.equal(registered.url, "https://trueink.xyz/api/telegram");
  assert.equal(JSON.stringify(registered).includes(TOKEN), false);
  assert.equal(JSON.stringify(registered).includes(secret), false);
  const setWebhook = calls.find((call) => call.url.endsWith("/setWebhook"));
  assert.equal(setWebhook.body.url, "https://trueink.xyz/api/telegram");
  assert.equal(setWebhook.body.secret_token, secret);
  assert.deepEqual(setWebhook.body.allowed_updates, ["message"]);
  assert.equal(calls.every((call) => call.url.includes(TOKEN)), true);
});

test("non-message updates return 200 without sending", async () => {
  let sent = 0;
  const result = await handleTelegramUpdate({
    env: { TRUEINK_TG_BOT_TOKEN: TOKEN },
    headerSecret: deriveWebhookSecret(TOKEN),
    body: { edited_message: { text: "ignored" } },
    scan: async () => scanFixture(),
    send: async () => {
      sent += 1;
    },
  });
  assert.equal(result.status, 200);
  assert.equal(sent, 0);
});
