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

| Plan | Price per 30 days | Requests/day | Requests/minute | Keys per wallet |
|---|---:|---:|---:|---:|
| Free | 0 | 5,000 | 60 | 5 |
| Builder | 19 USDT | 25,000 | 300 | 10 |
| Pro | 79 USDT | 250,000 | 1,200 | 25 |

Paid plans are sold on mainnet in USDT. The Enugu testnet API is free and uses the Free plan.

## Subscription duration and expiry

Paid plan durations are 1, 3, 6 or 12 months, with each month equal to 30 days.

- Buying the same plan while active extends the existing expiry.
- Switching to a different plan starts its new term immediately; the remaining time on the prior plan is not carried over.

## Payment verification

When purchases are enabled, the backend verifies payment on-chain, including network, token, treasury, exact amount, authenticated wallet and required confirmations. Send the exact price for the chosen plan and months from the wallet you signed in with. Payment transactions must be less than 24 hours old and cannot be reused (a reused transaction returns HTTP 409).

Check `GET /plans` and the official app before paying. Do not send payment unless network, token, price and treasury match the live configuration.
