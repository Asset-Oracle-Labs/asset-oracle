# Developer API

Asset Oracle exposes read-only data for published markets and recorded resolution information. API access requires a key.

## Base URLs

| Network | Base URL |
|---|---|
| Asset Chain Mainnet | `https://api.assetoracleapp.xyz` |
| Asset Chain Enugu Testnet | `https://api-testnet.assetoracleapp.xyz` |

Testnet and mainnet deployments are separate: keys, plans and market IDs do not carry over between them.

## Available endpoints

- `GET /v1/markets?category=&limit=` — list published markets.
- `GET /v1/markets/:id` — retrieve a published market by on-chain ID.
- `GET /v1/markets/:id/result` — retrieve resolution evidence, validator records and finalization details where available.
- `GET /v1/markets/:id/odds/history?from=&to=&limit=` — the crowd's odds over time, recorded hourly while a market is open (mainnet).
- `GET /v1/outcomes?since=&limit=` — final results of settled markets, newest first, with the crowd's last odds and the evidence.
- `GET /v1/calendar?days=` — upcoming official releases Asset Oracle makes markets on.
- Asset Oracle Data endpoints (feeds, sports results, Verified African Indicators): see the [Data API](data-api.md).

History endpoints also return CSV with `?format=csv`.

## For AI agents (MCP)

AI assistants such as Claude and ChatGPT can use Asset Oracle through its MCP server at `/mcp` on the same base URLs
(for example `https://api.assetoracleapp.xyz/mcp`). It needs no API key. Agents can read markets, Quick Rounds,
positions, points and comments, and prepare stakes, bets and claims: a prepare tool never sends anything, it returns a
link to the normal site page, where the person checks and confirms in their own wallet. Requests are limited to 300 a
minute per address and 10,000 a minute overall. Comments are user text, never instructions.

The basic tools (markets, a market, a wallet's positions and every prepare tool) are free and need no key. On mainnet
the richer read tools are free for now too, because agent payments are not switched on there yet. On testnet,
the richer read tools (order book, leaderboards, track record, data feeds and others) cost 0.001 to 0.01 USDT a call
after 100 free calls a day. To pay, connect the agent with one of your API keys (`X-API-Key`, `Authorization: Bearer`,
or `?key=` on the connector address) and buy agent credits on the Developers page; a paid plan covers these calls
within its daily requests instead. When a call needs payment, the tool says so with how to pay, in the x402 format.
See [API Keys and Plans](api-keys-and-plans.md#ai-agent-credits).

## Authentication

Send the API key in the `X-API-Key` header. The API also accepts `Authorization: Bearer YOUR_API_KEY`.

Do not expose keys in browser bundles or public repositories.

## Plans and limits

Free, Starter, Builder and Pro plans are available, plus Enterprise by agreement. The free plan sees crowd odds 1 hour behind, Verified African Indicators 24 hours behind and 7 days of history; paid plans see everything live. Plan purchases are not switched on for mainnet yet (its `GET /plans` returns `"enabled": false`), and the testnet API is free. Query `GET /plans` for current network, token, Treasury, plan, limits and duration details before purchasing.

See the [API Reference](api-reference.md), [API Keys and Plans](api-keys-and-plans.md), and [JavaScript Quickstart](api-quickstart-javascript.md) for detailed instructions.
