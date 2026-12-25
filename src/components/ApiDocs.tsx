"use client";

import { CopyButton } from "@/components/CopyButton";

const MCP_LEADERBOARD = `{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "trueink_leaderboard",
    "arguments": { "limit": 2, "network": "mainnet" }
  }
}`;

const MCP_SCORE = `{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "trueink_score_token",
    "arguments": {
      "address": "0x2d270e6886d130d724215a266106e6832161eaed",
      "network": "mainnet"
    }
  }
}`;

const LEADERBOARD_EXAMPLE = `{
  "items": [
    {
      "network": "mainnet",
      "address": "<stored token address>",
      "name": "<stored token name>",
      "symbol": "<stored token symbol>",
      "score": "<stored Builder Score>",
      "trueink_launched": "<boolean>",
      "verified_source": "<boolean>",
      "zero_bundle_flags": "<boolean>",
      "wallet_age_days": "<number or null>"
    }
  ]
}`;

const BADGE_MD = "[![TrueInk](https://trueink.xyz/api/badge/0x2d270e6886d130d724215a266106e6832161eaed)](https://trueink.xyz/token/0x2d270e6886d130d724215a266106e6832161eaed)";
const BADGE_HTML = `<a href="https://trueink.xyz/token/0x2d270e6886d130d724215a266106e6832161eaed"><img src="https://trueink.xyz/api/badge/0x2d270e6886d130d724215a266106e6832161eaed" alt="TrueInk score" /></a>`;

function Block({ title, value }: { title: string; value: string }) {
  return (
    <div className="api-block">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{title}</strong>
        <CopyButton text={value} />
      </div>
      <pre>{value}</pre>
    </div>
  );
}

export function ApiDocs() {
  return (
    <>
      <p className="lede">
        Platforms and aggregators should use the dedicated reference at <a href="/docs/integrations">/docs/integrations</a>.
      </p>
      <h2>Public MCP</h2>
      <p className="lede">
        POST JSON-RPC 2.0 to <span className="mono">https://trueink.xyz/api/mcp</span>. Tools: <span className="mono">trueink_score_token</span> and <span className="mono">trueink_leaderboard</span>. Leaderboard rows use <span className="mono">trueink_launched</span>.
      </p>
      <Block title="Score a token" value={MCP_SCORE} />
      <Block title="Read the leaderboard" value={MCP_LEADERBOARD} />
      <p className="lede">The live leaderboard returns stored scan rows. Field names are shown below; values come from the database at request time.</p>
      <Block title="Leaderboard response fields" value={LEADERBOARD_EXAMPLE} />

      <h2 style={{ marginTop: 28 }}>REST JSON</h2>
      <table>
        <thead><tr><th>Method</th><th>Path</th><th>Purpose</th></tr></thead>
        <tbody>
          <tr><td className="mono">POST</td><td className="mono">/api/scan</td><td>Scan one token. Body: address, optional network.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/leaderboard</td><td>Stored scans. Optional network, launched, verified, clean, limit.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/mcp</td><td>MCP endpoint metadata.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/new-on-ink</td><td>Recently verified or active Ink Mainnet ERC-20 tokens.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/token-meta</td><td>Explorer icon URL. Query: address, optional network.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/badge/[address]</td><td>Live SVG score badge.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/og/token/[address]</td><td>1200×630 PNG report card.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/artwork/[network]/[address]</td><td>Registered launch artwork, if stored.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/launches/challenge</td><td>Issue a registration challenge for a TrueInk token.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/launches</td><td>Register a signed TrueInk launch.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/telegram</td><td>Telegram webhook. Returns 503 until configured.</td></tr>
        </tbody>
      </table>

      <h2 style={{ marginTop: 28 }}>Embeddable badge</h2>
      <p className="lede">
        <span className="mono">GET https://trueink.xyz/api/badge/&lt;address&gt;</span> returns <span className="mono">image/svg+xml</span> with the live score and risk label, or an honest Unscanned / Unavailable state.
      </p>
      <p>
        <img src="/api/badge/0x2d270e6886d130d724215a266106e6832161eaed" alt="TrueInk USDC badge" />
      </p>
      <Block title="Markdown" value={BADGE_MD} />
      <Block title="HTML" value={BADGE_HTML} />

      <h2 style={{ marginTop: 28 }}>Telegram webhook</h2>
      <p className="lede">
        Set <span className="mono">TRUEINK_TG_BOT_TOKEN</span> in the host environment, then point the bot webhook at <span className="mono">https://trueink.xyz/api/telegram</span>. If <span className="mono">TELEGRAM_WEBHOOK_SECRET</span> is unset, TrueInk derives the webhook secret from the bot token. If the bot token is unset, the route returns HTTP 503 and does not score or send messages. <span className="mono">GET /api/telegram</span> registers that webhook when the bot token is present. Send <span className="mono">/start</span> or paste an Ink Mainnet ERC-20 address.
      </p>
    </>
  );
}
