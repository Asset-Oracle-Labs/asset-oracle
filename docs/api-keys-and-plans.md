# API Keys and Plans

Creating a key means accepting the [API Terms of Use](api-terms.md) (version 1).

API data keys are created and managed by signing in with an EVM wallet. Key management uses a wallet session; requests to the published-market data API use an API key.

## Wallet sign-in and key management

The wallet-key endpoints use the same base URL as the data API (see [Developer API](developer-api.md#base-urls)):

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/keys/nonce` | Request a single-use sign-in nonce/message. Body: `{ "address": "0x..." }`. |
| POST | `/keys/session` | Submit wallet address, exact issued message and signature to create a session. |
| POST | `/keys/session/revoke` | Revoke the current wallet session. |
| GET | `/keys` | List your keys and plan/usage details. |
| POST | `/keys/plan` | Activate a paid plan after payment, when enabled. Body: `{ "plan": "builder" \| "pro", "months": 1 \| 3 \| 6 \| 12, "txHash": "0x..." }`. |
| POST | `/keys` | Create a key. Optional body label. The key is shown once. |
| DELETE | `/keys/:id` | Revoke a key owned by the authenticated wallet. |

For authenticated key-management requests, send the wallet session as `Authorization: Bearer SESSION_TOKEN` and your wallet address as `X-Wallet-Address`. Do not confuse this session token with your data API key.

The sign-in message follows Sign-In with Ethereum (EIP-4361) and does not trigger a blockchain transaction or cost gas.

A nonce is single-use and expires after 30 minutes. Wallet sessions expire after seven days of inactivity and cannot last longer than 30 days from creation; activity refreshes the idle expiry. Re-authenticate when a session expires.

Creating a key when you already have your plan's maximum number of active keys returns HTTP 409; revoke a key first.

## API key handling

- Store API keys in server-side environment variables or a secure secret manager.
- Do not commit keys to source control or place them in browser code, public repositories or screenshots.
- Use separate keys for different applications when practical.
- Revoke a key immediately if it is exposed.
- Use your data API key in `X-API-Key` or `Authorization: Bearer YOUR_API_KEY` on data requests.

## Plans and current implementation

A plan belongs to a wallet and covers all of that wallet's keys. Deployments may gate purchases; check `GET /plans` for live configuration.

| Plan | Price per 30 days | Requests/day | Requests/minute | Keys per wallet | What you see |
|---|---:|---:|---:|---:|---|
| Free | 0 | 1,000 | 30 | 3 | 7 days of history; crowd odds 1 hour behind; Verified African Indicators 24 hours behind |
| Starter | 15 USDT | 10,000 | 120 | 5 | Live data; 90 days of history |
| Builder | 49 USDT | 50,000 | 300 | 10 | Live data; full history |
| Pro | 249 USDT | 250,000 | 1,200 | 25 | Live data; full history |
| Enterprise | From 499 USDT, by agreement | Custom | Custom | Custom | Bulk history, the right to republish our data, custom feeds. Contact support@assetoracleapp.xyz |

Paid plans are priced in USDT, and **12 months cost the price of 10.** A launch offer may discount Starter and
Builder for a limited time; `GET /plans` shows it and the exact total for each length.

**Mainnet:** plan purchases are not switched on yet. Mainnet's `GET /plans` returns `"enabled": false`, and the
Developers page does not take payment there until it is. Free keys work on mainnet now.

When a plan limits history, an earlier `from` or `since` is moved to the start of the window and the response carries
an `X-API-History-Limited` header. Sports results by date older than the window return `403 PLAN_HISTORY_LIMIT`.

On mainnet, feeds whose provider licence does not allow resale (CoinGecko, CoinMarketCap and ExchangeRate-API prices)
are not served through the API. Everything Asset Oracle produces is: crowd odds, outcomes, Verified African Indicators,
Asset Chain token data and official figures.

## AI agent credits

AI agents that use Asset Oracle through its MCP connector get the basic tools free. The richer read tools cost
0.001, 0.005 or 0.01 USDT a call (`GET /credits` lists them). Each wallet gets 100 such calls a day free; after that a
call is paid from the wallet's prepaid credits, or covered by a paid plan within its daily requests, when the agent
connects with one of the wallet's keys. Credits come in packs of 1, 5, 25 or 100 USDT, bought on the Developers page
like a plan (or `POST /keys/credits` with the pack and transaction hash). Credits don't expire and aren't refunded.

**Mainnet:** agent payments are not switched on yet, so on mainnet the richer tools are free for now and no credits are
sold. Testnet charges them as above. `GET /credits` shows whether payments are on for that network.

The Enugu testnet API is free: its Free plan has 5,000 requests a day and 60 a minute, with every feed, live.

## Subscription duration and expiry

Paid plan durations are 1, 3, 6 or 12 months, with each month equal to 30 days. 12 months are charged as 10.

- Buying the same plan while active extends the existing expiry.
- Switching to a different plan starts its new term immediately; the remaining time on the prior plan is not carried over.

## Payment verification

When purchases are enabled, the backend verifies payment on-chain, including network, token, treasury, exact amount, authenticated wallet and required confirmations. Send the exact price for the chosen plan and months from the wallet you signed in with. Payment transactions must be less than 24 hours old and cannot be reused (a reused transaction returns HTTP 409).

Check `GET /plans` and the official app before paying. Do not send payment unless network, token, price and treasury match the live configuration.
