"use client";

import { CopyButton } from "@/components/CopyButton";

const USDC = "0x2d270e6886d130d724215a266106e6832161eaed";

const CURL_RADAR = `curl -sS "https://trueink.xyz/api/new-on-ink"`;
const CURL_LEADERBOARD = `curl -sS "https://trueink.xyz/api/leaderboard?network=mainnet&launched=1&limit=10"`;
const CURL_SCAN = `curl -sS https://trueink.xyz/api/scan \\
  -H "content-type: application/json" \\
  -d '{"address":"${USDC}","network":"mainnet"}'`;
const CURL_MCP_GET = `curl -sS "https://trueink.xyz/api/mcp"`;
const CURL_MCP_SCORE = `curl -sS https://trueink.xyz/api/mcp \\
  -H "content-type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"trueink_score_token","arguments":{"address":"${USDC}","network":"mainnet"}}}'`;
const CURL_MCP_BOARD = `curl -sS https://trueink.xyz/api/mcp \\
  -H "content-type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"trueink_leaderboard","arguments":{"limit":10,"network":"mainnet"}}}'`;
const CURL_BADGE = `curl -sS "https://trueink.xyz/api/badge/${USDC}"`;
const CURL_OG = `curl -sS "https://trueink.xyz/api/og/token/${USDC}" -o trueink-og.png`;
const CURL_META = `curl -sS "https://trueink.xyz/api/token-meta?address=${USDC}&network=mainnet"`;
const CURL_ART = `curl -sS "https://trueink.xyz/api/artwork/mainnet/<registered-token-address>"`;
const CURL_CHALLENGE = `curl -sS https://trueink.xyz/api/launches/challenge \\
  -H "content-type: application/json" \\
  -d '{"address":"<trueink-token-address>","network":"sepolia"}'`;

const RADAR_SCHEMA = `{
  "ok": true,
  "fetchedAt": "<ISO-8601 timestamp>",
  "items": [
    {
      "address": "<lowercase 0x address>",
      "name": "<token name or Unnamed token>",
      "symbol": "<token symbol or TOKEN>",
      "holdersCount": "<number or null>",
      "source": "recently-verified | recently-active",
      "seenAt": "<ISO-8601 timestamp or null>"
    }
  ]
}`;

const RADAR_ERROR = `{
  "ok": false,
  "items": [],
  "error": "<explorer error>",
  "fetchedAt": "<ISO-8601 timestamp>"
}`;

const LEADERBOARD_SCHEMA = `{
  "items": [
    {
      "network": "mainnet | sepolia",
      "address": "<lowercase 0x address>",
      "name": "<string or null>",
      "symbol": "<string or null>",
      "score": "<integer 0-100>",
      "trueink_launched": "<boolean>",
      "verified_source": "<boolean>",
      "zero_bundle_flags": "<boolean>",
      "wallet_age_days": "<number or null>",
      "scanned_at": "<timestamp>"
    }
  ]
}`;

const SCAN_SCHEMA = `{
  "network": "mainnet | sepolia",
  "address": "<lowercase 0x address>",
  "name": "<string>",
  "symbol": "<string>",
  "decimals": "<number>",
  "totalSupply": "<integer string>",
  "holdersCount": "<number or null>",
  "score": "<integer 0-100>",
  "categories": [{ "id": "<string>", "label": "<string>", "score": "<number>", "max": "<number>", "notes": ["<string>"] }],
  "flags": [{ "id": "<string>", "severity": "good | warn | bad | info", "title": "<string>", "detail": "<string>" }],
  "verifiedSource": "<boolean>",
  "trueinkLaunched": "<boolean>",
  "inkproofLaunched": "<boolean, same value as trueinkLaunched>",
  "zeroBundleFlags": "<boolean>",
  "deployer": "<address or null>",
  "deployerAgeDays": "<number or null>",
  "deployerTxCount": "<number or null>",
  "owner": "<address or null>",
  "renounced": "<boolean>",
  "proxy": "<boolean>",
  "implementation": "<address or null>",
  "topHolders": [{ "address": "<address>", "share": "<number>", "contract": "<boolean>", "ageDays": "<number or null>" }],
  "earlyTransfers": [{ "block": "<number>", "from": "<address>", "to": "<address>", "amount": "<string>", "tx": "<hash>" }],
  "sources": ["Ink JSON-RPC", "Blockscout API v2"],
  "scannedAt": "<ISO-8601 timestamp>",
  "explorer": "<explorer token URL>",
  "notes": ["<string>"]
}`;

const MCP_GET_SCHEMA = `{
  "name": "trueink",
  "transport": "JSON-RPC 2.0 over HTTP POST",
  "endpoint": "/api/mcp",
  "tools": ["trueink_score_token", "trueink_leaderboard"]
}`;

const MCP_SCORE_SCHEMA = `{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{ "type": "text", "text": "<ScanResult JSON string>" }],
    "structuredContent": { "...ScanResult fields..." }
  }
}`;

const MCP_BOARD_SCHEMA = `{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [{ "type": "text", "text": "<leaderboard JSON string>" }],
    "structuredContent": {
      "items": [{
        "network": "mainnet | sepolia",
        "address": "<lowercase 0x address>",
        "name": "<string or null>",
        "symbol": "<string or null>",
        "score": "<integer>",
        "trueink_launched": "<boolean>",
        "verified_source": "<boolean>",
        "zero_bundle_flags": "<boolean>",
        "wallet_age_days": "<number or null>"
      }]
    }
  }
}`;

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

export function IntegrationsDocs() {
  return (
    <>
      <p className="note-banner">
        Scores are evidence summaries, not financial advice and not investment advice. TrueInk is not affiliated with Kraken, Payward, or the Ink Foundation.
      </p>

      <h2 id="overview">Overview</h2>
      <p className="lede">
        TrueInk is an independent scanner and launch registry for Ink ERC-20 tokens. Aggregators and wallets can read live scores, the New on Ink radar, stored leaderboard rows, SVG badges, and Open Graph cards from <span className="mono">https://trueink.xyz</span>. The public APIs never ask for a private key and never submit a transaction.
      </p>
      <p>
        Canonical site: <span className="mono">https://trueink.xyz</span>. This page documents the routes, contracts, and registry that exist in the current TrueInk codebase.
      </p>

      <h2 id="networks">Network metadata</h2>
      <div className="docs-table">
      <table>
        <thead>
          <tr><th>Network</th><th>ID</th><th>Chain ID</th><th>Public RPC used by TrueInk</th><th>Explorer</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Ink Mainnet</td>
            <td className="mono">mainnet</td>
            <td className="mono">57073</td>
            <td className="mono">https://rpc-gel.inkonchain.com</td>
            <td className="mono">https://explorer.inkonchain.com</td>
          </tr>
          <tr>
            <td>Ink Sepolia</td>
            <td className="mono">sepolia</td>
            <td className="mono">763373</td>
            <td className="mono">https://rpc-gel-sepolia.inkonchain.com</td>
            <td className="mono">https://explorer-sepolia.inkonchain.com</td>
          </tr>
        </tbody>
      </table>
      </div>
      <p>
        Scans, badges, Open Graph cards, token metadata, and launch registration accept <span className="mono">network=mainnet</span> or <span className="mono">network=sepolia</span>. Any other value is treated as mainnet. The New on Ink radar reads Ink Mainnet only. Launch Studio defaults to Ink Sepolia so builders can rehearse before mainnet.
      </p>
      <p>
        Explorer API base URLs used by the scanner: <span className="mono">https://explorer.inkonchain.com/api/v2</span> and <span className="mono">https://explorer-sepolia.inkonchain.com/api/v2</span>.
      </p>

      <h2 id="architecture">Architecture honesty</h2>
      <p>
        The repository contains two MIT Solidity contracts: <span className="mono">contracts/TrueInkToken.sol</span> and <span className="mono">contracts/TrueInkFactory.sol</span>. Compiler settings in the generated artifacts are Solidity 0.8.28, optimizer 200 runs, <span className="mono">viaIR</span>, and <span className="mono">evmVersion</span> paris. The contracts have not yet undergone an independent third-party audit.
      </p>
      <p>
        <strong>No TrueInk factory address is recorded in this repository, and none is published as a live mainnet deployment.</strong> Launch Studio deploys compiled <span className="mono">TrueInkToken</span> bytecode from the builder&apos;s own wallet. The optional factory source can deploy the same token and emit <span className="mono">TokenLaunched</span>, but the studio does not call a factory, and TrueInk does not index factory events today.
      </p>
      <p>
        The live registry is an application database table named <span className="mono">launches</span>, keyed by <span className="mono">network</span> and token <span className="mono">address</span>. A row is written only after signed registration succeeds. There is no on-chain TrueInk registry contract.
      </p>
      <h3>TrueInkToken</h3>
      <ul>
        <li>Tag: <span className="mono">proofTag()</span> returns <span className="mono">TrueInkToken/1</span>. The scanner also accepts the legacy tag <span className="mono">InkProofToken/1</span>.</li>
        <li>Fixed supply minted once in the constructor. No mint, blacklist, pause, fee, or balance-pull.</li>
        <li>Events: <span className="mono">Transfer</span>, <span className="mono">Approval</span>, <span className="mono">OwnershipRenounced</span>, <span className="mono">LiquidityPairSet</span>.</li>
        <li>Owner may call <span className="mono">setLiquidityPair</span> once, then <span className="mono">renounceOwnership</span>. The declared LP lock days are a public commitment; the token does not custody liquidity.</li>
      </ul>
      <h3>TrueInkFactory</h3>
      <ul>
        <li>Tag: <span className="mono">proofTag()</span> returns <span className="mono">TrueInkFactory/1</span>.</li>
        <li>No owner and no fee. Records <span className="mono">allTokens</span>, <span className="mono">creatorOf</span>, and <span className="mono">isLaunch</span>.</li>
        <li>Event: <span className="mono">TokenLaunched(token, creator, name, symbol, totalSupply, manifestHash)</span>.</li>
        <li>Status: source and tests exist. No deployed factory address is configured in the app.</li>
      </ul>

      <h2 id="endpoints">Discovery and data endpoints</h2>
      <p className="lede">
        Base URL for every example: <span className="mono">https://trueink.xyz</span>. JSON field names below match the live route handlers.
      </p>
      <div className="docs-table">
      <table>
        <thead>
          <tr><th>Method</th><th>Path</th><th>Returns</th></tr>
        </thead>
        <tbody>
          <tr><td className="mono">GET</td><td className="mono">/api/new-on-ink</td><td>Recently verified or active Ink Mainnet ERC-20 tokens from the public explorer.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/leaderboard</td><td>Stored scans. Query: <span className="mono">network</span>, <span className="mono">launched=1</span>, <span className="mono">verified=1</span>, <span className="mono">clean=1</span>, <span className="mono">limit</span> 1–50, default 25.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/scan</td><td>Live scan for one token. Body: <span className="mono">address</span>, optional <span className="mono">network</span>, optional <span className="mono">fresh</span>.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/mcp</td><td>MCP endpoint metadata and tool names.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/mcp</td><td>JSON-RPC 2.0. Tools: <span className="mono">trueink_score_token</span>, <span className="mono">trueink_leaderboard</span>.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/badge/[address]</td><td>SVG badge. Query: optional <span className="mono">network</span>, <span className="mono">live=0</span> to use a stored scan only.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/og/token/[address]</td><td>1200×630 PNG report card. Query: optional <span className="mono">network</span>.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/token-meta</td><td>Explorer icon URL. Query: <span className="mono">address</span>, optional <span className="mono">network</span>.</td></tr>
          <tr><td className="mono">GET</td><td className="mono">/api/artwork/[network]/[address]</td><td>Registered launch artwork bytes, if stored.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/launches/challenge</td><td>Issue a 10-minute registration challenge for a tagged TrueInk token.</td></tr>
          <tr><td className="mono">POST</td><td className="mono">/api/launches</td><td>Register a signed launch and return a fresh scan.</td></tr>
        </tbody>
      </table>
      </div>

      <h3>GET /api/new-on-ink</h3>
      <p>Success is HTTP 200. If the explorer cannot be reached, the route returns HTTP 503 with <span className="mono">ok: false</span>. The radar cache inside the process is 90 seconds. The handler sets <span className="mono">Cache-Control: public, max-age=60, stale-while-revalidate=60</span> on success and <span className="mono">no-store</span> on explorer failure.</p>
      <Block title="curl" value={CURL_RADAR} />
      <Block title="Success fields" value={RADAR_SCHEMA} />
      <Block title="Explorer failure fields" value={RADAR_ERROR} />

      <h3>GET /api/leaderboard</h3>
      <p>Returns stored scan rows only. This route does not apply the in-memory rate limiter used by the other public APIs. <span className="mono">launched=1</span> keeps rows whose stored <span className="mono">trueink_launched</span> flag is true.</p>
      <Block title="curl" value={CURL_LEADERBOARD} />
      <Block title="Response fields" value={LEADERBOARD_SCHEMA} />

      <h3>POST /api/scan</h3>
      <p>Invalid JSON or address returns HTTP 400. A failed live scan returns HTTP 502 with <span className="mono">{"{ error }"}</span>. Rate limit returns HTTP 429.</p>
      <Block title="curl" value={CURL_SCAN} />
      <Block title="ScanResult fields" value={SCAN_SCHEMA} />

      <h3>GET and POST /api/mcp</h3>
      <p>
        POST accepts JSON-RPC 2.0 methods <span className="mono">initialize</span>, <span className="mono">notifications/initialized</span>, <span className="mono">ping</span>, <span className="mono">tools/list</span>, and <span className="mono">tools/call</span>. Legacy tool names <span className="mono">inkproof_score_token</span> and <span className="mono">inkproof_leaderboard</span> still resolve. MCP leaderboard rows expose <span className="mono">trueink_launched</span> and omit <span className="mono">scanned_at</span>.
      </p>
      <Block title="GET metadata" value={CURL_MCP_GET} />
      <Block title="GET fields" value={MCP_GET_SCHEMA} />
      <Block title="Score a token" value={CURL_MCP_SCORE} />
      <Block title="Score result fields" value={MCP_SCORE_SCHEMA} />
      <Block title="Read the leaderboard" value={CURL_MCP_BOARD} />
      <Block title="Leaderboard result fields" value={MCP_BOARD_SCHEMA} />

      <h3>GET /api/badge/[address]</h3>
      <p>
        Returns <span className="mono">image/svg+xml</span>. A scored badge shows the symbol, score, and risk label. Other states render <span className="mono">TrueInk Unscanned</span>, <span className="mono">TrueInk Unavailable</span>, or <span className="mono">TrueInk Rate limited</span>. Invalid address: HTTP 400. Rate limit: HTTP 429 with the rate-limited SVG. Handler cache: <span className="mono">public, max-age=60, stale-while-revalidate=120</span>. Live scans used by the badge are cached in process for 90 seconds.
      </p>
      <Block title="curl" value={CURL_BADGE} />

      <h3>GET /api/og/token/[address]</h3>
      <p>
        Returns <span className="mono">image/png</span>. Invalid address: HTTP 400 with body <span className="mono">Invalid address</span>. Rate limit: HTTP 429 with body <span className="mono">Too many requests</span>. Handler cache: <span className="mono">public, max-age=60, stale-while-revalidate=120</span>.
      </p>
      <Block title="curl" value={CURL_OG} />

      <h3>GET /api/token-meta</h3>
      <p>Returns <span className="mono">{"{ iconUrl }"}</span>. <span className="mono">iconUrl</span> is an <span className="mono">https://</span> explorer icon or <span className="mono">null</span>. Invalid address: HTTP 400. Rate limit: HTTP 429, still with <span className="mono">iconUrl: null</span>.</p>
      <Block title="curl" value={CURL_META} />
      <Block title="Response fields" value={`{ "iconUrl": "<https URL or null>" }`} />

      <h3>GET /api/artwork/[network]/[address]</h3>
      <p>Returns the stored artwork bytes with the stored image MIME type and <span className="mono">Cache-Control: public, max-age=300</span>. Missing artwork or invalid address: HTTP 404 with body <span className="mono">Not found</span>.</p>
      <Block title="curl" value={CURL_ART} />

      <h2 id="launches">How integrators identify TrueInk launches</h2>
      <p>
        Public leaderboard and MCP rows use the boolean field <span className="mono">trueink_launched</span>. Scan JSON uses <span className="mono">trueinkLaunched</span>, with <span className="mono">inkproofLaunched</span> set to the same value for older clients.
      </p>
      <p>A scan sets that flag to true when either of these is true:</p>
      <ul>
        <li>The <span className="mono">launches</span> table already has a registered row for that network and address.</li>
        <li>The contract&apos;s <span className="mono">proofTag()</span> call returns <span className="mono">TrueInkToken/1</span> or the legacy <span className="mono">InkProofToken/1</span>.</li>
      </ul>
      <p>
        A tagged token can therefore appear as launched before directory registration. Registration is still required to store listing metadata and artwork. Integrators that need the signed directory record should treat a <span className="mono">launches</span> row, or a successful registration response, as the listing proof. The public read APIs do not currently expose a separate directory dump; <span className="mono">GET /api/leaderboard?launched=1</span> filters stored scans by the boolean flag.
      </p>
      <h3>Proof-of-Builder registration</h3>
      <ol>
        <li>The builder deploys <span className="mono">TrueInkToken</span> from their wallet. The server never holds a private key.</li>
        <li><span className="mono">POST /api/launches/challenge</span> checks that bytecode exists and that <span className="mono">proofTag()</span> is <span className="mono">TrueInkToken/1</span>, then returns <span className="mono">{"{ nonce, issuedAt }"}</span>. Challenges expire after 10 minutes. At most 3 unused challenges may be open for one token.</li>
        <li>The wallet signs this EIP-191 message, with lowercase addresses and hashes:</li>
      </ol>
      <pre>{`TrueInk launch registration
domain: trueink.xyz
chainId: <57073 or 763373>
token: <lowercase address>
nonce: <challenge nonce>
issuedAt: <challenge issuedAt>
payloadHash: <keccak256 of the canonical listing JSON>`}</pre>
      <p>
        The canonical listing JSON includes <span className="mono">address</span>, <span className="mono">artworkHash</span>, <span className="mono">chainId</span>, <span className="mono">description</span>, <span className="mono">githubUrl</span>, <span className="mono">manifestHash</span>, <span className="mono">name</span>, <span className="mono">network</span>, <span className="mono">symbol</span>, <span className="mono">websiteUrl</span>, and <span className="mono">xHandle</span>.
      </p>
      <ol start={4}>
        <li><span className="mono">POST /api/launches</span> recovers the signer, requires that signer to be the explorer creator, current <span className="mono">owner()</span>, <span className="mono">launcher()</span>, or creation-transaction sender, consumes the challenge, re-checks the token tag, stores the listing, and returns <span className="mono">{"{ ok: true, scan }"}</span>.</li>
      </ol>
      <Block title="Challenge curl" value={CURL_CHALLENGE} />
      <p>
        Challenge errors: HTTP 400 for a bad address, missing contract, or wrong tag; HTTP 429 for rate limits or too many open challenges. Registration errors: HTTP 401 for a missing, malformed, expired, reused, or mismatched signature; HTTP 403 if the signer is not a token controller; HTTP 400 if the contract is missing or untagged.
      </p>

      <h3>Canonical and bridged tokens</h3>
      <p>
        These Ink Mainnet addresses are matched by network and address only. The token report shows a note that deductions describe raw contract and holder mechanics, not malicious intent. The score is unchanged.
      </p>
      <div className="docs-table">
      <table>
        <thead>
          <tr><th>Symbol</th><th>Name</th><th>Kind</th><th>Address</th></tr>
        </thead>
        <tbody>
          <tr><td className="mono">USDT0</td><td>USDT0</td><td>canonical stablecoin</td><td className="mono">0x0200c29006150606b650577bbe7b6248f58470c1</td></tr>
          <tr><td className="mono">USDC</td><td>USD Coin</td><td>canonical stablecoin</td><td className="mono">0x2d270e6886d130d724215a266106e6832161eaed</td></tr>
          <tr><td className="mono">KBTC</td><td>Kraken Wrapped BTC</td><td>bridged asset</td><td className="mono">0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98</td></tr>
          <tr><td className="mono">WETH</td><td>Wrapped Ether</td><td>wrapped native asset</td><td className="mono">0x4200000000000000000000000000000000000006</td></tr>
        </tbody>
      </table>
      </div>

      <h2 id="limits">Rate limits, freshness, and errors</h2>
      <p>
        Rate-limited routes key the client from the last <span className="mono">X-Forwarded-For</span> hop, then <span className="mono">X-Real-IP</span>, then <span className="mono">local</span>. Each route also has a process-wide cap. Windows are 60 seconds. The handlers do not emit <span className="mono">Retry-After</span> or <span className="mono">X-RateLimit-*</span> headers.
      </p>
      <div className="docs-table">
      <table>
        <thead>
          <tr><th>Route</th><th>Per client / 60s</th><th>Global / 60s</th><th>Limited response</th></tr>
        </thead>
        <tbody>
          <tr><td className="mono">POST /api/scan</td><td className="mono">12</td><td className="mono">120</td><td>HTTP 429 JSON</td></tr>
          <tr><td className="mono">POST /api/mcp</td><td className="mono">30</td><td className="mono">180</td><td>HTTP 429 JSON-RPC error <span className="mono">-32000</span></td></tr>
          <tr><td className="mono">GET /api/new-on-ink</td><td className="mono">30</td><td className="mono">60</td><td>HTTP 429 JSON</td></tr>
          <tr><td className="mono">GET /api/badge/[address]</td><td className="mono">30</td><td className="mono">90</td><td>HTTP 429 SVG</td></tr>
          <tr><td className="mono">GET /api/og/token/[address]</td><td className="mono">20</td><td className="mono">60</td><td>HTTP 429 text</td></tr>
          <tr><td className="mono">GET /api/token-meta</td><td className="mono">40</td><td className="mono">120</td><td>HTTP 429 JSON</td></tr>
          <tr><td className="mono">POST /api/launches/challenge</td><td className="mono">12</td><td className="mono">48</td><td>HTTP 429 JSON</td></tr>
          <tr><td className="mono">POST /api/launches</td><td className="mono">8</td><td className="mono">32</td><td>HTTP 429 JSON</td></tr>
          <tr><td className="mono">GET /api/leaderboard</td><td className="mono">none</td><td className="mono">none</td><td>—</td></tr>
          <tr><td className="mono">GET /api/artwork/[network]/[address]</td><td className="mono">none</td><td className="mono">none</td><td>—</td></tr>
        </tbody>
      </table>
      </div>
      <ul>
        <li>Radar process cache: 90 seconds. Badge and Open Graph live scans: 90 seconds. Artwork: 300 seconds when present.</li>
        <li>A stored leaderboard row is as fresh as its <span className="mono">scanned_at</span> value. A live scan writes a new row.</li>
        <li>Missing explorer or RPC data is reported as unavailable checks or notes. TrueInk does not invent holder counts, scores, or launch records.</li>
      </ul>

      <h2 id="contact">Open source and integration contact</h2>
      <ul>
        <li>Source: <a href="https://github.com/trueinkxyz/trueink">https://github.com/trueinkxyz/trueink</a> (MIT)</li>
        <li>Email: <a href="mailto:hello@trueink.xyz">hello@trueink.xyz</a></li>
        <li>Telegram bot for token lookups: <span className="mono">@Trueinkbot</span></li>
        <li>API overview: <a href="/api">/api</a></li>
        <li>MCP setup: <a href="/mcp">/mcp</a></li>
      </ul>
      <p className="note-banner">
        TrueInk is not affiliated with Kraken, Payward, or the Ink Foundation. Scores are evidence summaries, not financial advice and not investment advice.
      </p>
    </>
  );
}
