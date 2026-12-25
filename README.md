# TrueInk

TrueInk is an open-source, tokenless Proof of Builder scanner and no-code fair-launch studio for the Ink L2.

- Live site: [https://trueink.xyz](https://trueink.xyz)
- Source: [https://github.com/trueinkxyz/trueink](https://github.com/trueinkxyz/trueink)
- X: [https://x.com/trueinkxyz](https://x.com/trueinkxyz)

It is independent software. It is not affiliated with, endorsed by, or operated by Kraken, Payward, or the Ink Foundation. There is no platform token and no presale.

## Proof of Builder scanner

Paste an Ink Mainnet or Ink Sepolia ERC-20 address. TrueInk scores the token from live Blockscout API v2 data and Ink JSON-RPC:

- verified source and dangerous controls
- deployer wallet age, transaction count, and prior deploys
- early buyer clusters, identical amounts, and shared funders
- holder concentration and young wallets
- ownership, renounce state, and proxy admin slots

The result is a 0–100 Builder Score with flags. Scores are evidence summaries, not investment advice.

The homepage also lists **New on Ink**: recently verified or recently active ERC-20 tokens from the public Ink Mainnet explorer. If the explorer is unreachable, the section shows an unavailable state.

Token reports include a dynamic Open Graph image at `https://trueink.xyz/api/og/token/<address>` and a **Share report on X** link.

## 4-step no-code fair launchpad

The launch studio at `/launch` deploys compiled `TrueInkToken` bytecode from the builder's own wallet. The server never holds a private key. Ink Sepolia is the default test network.

1. **Project** — name, symbol, supply, description, links, and optional artwork
2. **Guardrails** — max wallet, anti-snipe cooldown, planned LP lock days, optional renounce
3. **Source** — security checklist plus `TrueInkToken.sol` and `TrueInkFactory.sol`
4. **Deploy** — wallet deploy, then one EIP-191 signature to register the token

Registration is accepted only after the server recovers the signer and confirms on-chain that the wallet is the contract deployer or current owner.

## Builder Leaderboard

`/leaderboard` ranks previously scanned tokens by Builder Score, then deployer wallet age. Filters cover network, TrueInk launches, verified source, and clean early tape.

## Smart contracts

| Contract | Role |
| --- | --- |
| [`contracts/TrueInkToken.sol`](contracts/TrueInkToken.sol) | Fixed-supply ERC-20. Supply is minted once. No mint, blacklist, pause, fee, or balance-pull. Owner may set a liquidity pair once, then renounce. |
| [`contracts/TrueInkFactory.sol`](contracts/TrueInkFactory.sol) | Optional factory that deploys `TrueInkToken` and records each launch. No fee and no owner. |

Compiler settings: Solidity 0.8.28, optimizer 200 runs, `viaIR`, `evmVersion` paris.

The contracts are MIT licensed and have not yet undergone an independent third-party audit. See `/methodology#audit`.

## Integrations

Platform and aggregator reference: [https://trueink.xyz/docs/integrations](https://trueink.xyz/docs/integrations)

`/integrations` redirects to that page. It documents Ink network metadata, the current contract and registry model, public endpoints, `trueink_launched`, rate limits, and contact details.

## Public API

Documentation: [https://trueink.xyz/api](https://trueink.xyz/api)

Read-only JSON-RPC 2.0 over HTTP POST:

```text
https://trueink.xyz/api/mcp
```

Tools:

- `trueink_score_token` — score one token (`address`, optional `network`)
- `trueink_leaderboard` — read recent scans (`limit`, optional `network`). Rows include `trueink_launched`.

Embeddable badge:

```text
https://trueink.xyz/api/badge/<address>
```

The endpoint never asks for a private key and never submits a transaction.

## Telegram webhook

`POST /api/telegram` scores an Ink Mainnet address from a bot message and replies with the live score. Configure this host environment variable:

- `TRUEINK_TG_BOT_TOKEN`

If `TELEGRAM_WEBHOOK_SECRET` is unset, TrueInk derives the webhook secret from the bot token. If the bot token is unset, the route returns HTTP 503 and does not score tokens or call Telegram. `GET /api/telegram` registers `https://trueink.xyz/api/telegram` with Telegram when the bot token is present. Send `/start` or paste an Ink Mainnet ERC-20 address.

## Networks

| Network | Chain ID | RPC | Explorer |
| --- | --- | --- | --- |
| Ink Mainnet | 57073 | https://rpc-gel.inkonchain.com | https://explorer.inkonchain.com |
| Ink Sepolia | 763373 | https://rpc-gel-sepolia.inkonchain.com | https://explorer-sepolia.inkonchain.com |

## Develop

```bash
npm install
npm test
npm run dev
```

`npm test` compiles the contracts with solc and runs the unit tests. With no `DATABASE_URL`, local development stores scans in PGlite. Set `DATABASE_URL` to use Postgres.

## License

MIT. See [LICENSE](LICENSE).
