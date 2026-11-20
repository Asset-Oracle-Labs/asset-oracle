# API Keys and Plans

## Create and manage API keys

API key management is wallet-authenticated. The API uses a signed wallet message to establish a session before key operations.

The developer API key-management flow is:

1. Request a nonce for your wallet.
2. Sign the authentication message with that wallet.
3. Exchange the signature for a wallet session.
4. Use the authenticated session to list, create or revoke API keys.

Key-management routes are separate from the read-only market data endpoints. They are protected by rate limits.

## API key handling

- Keep API keys private and store them in server-side environment variables or a secure secret manager.
- Do not commit keys to source control or place them in browser code, public repositories or screenshots.
- Use separate keys for different applications when practical.
- Revoke a key immediately if it is exposed.
- Send keys using the `X-API-Key` header.

## Plans

The backend currently defines three plan tiers. Values shown here reflect the repository implementation at the time this documentation was generated; deployments can be gated or differ, so verify live values using `GET /plans`.

| Plan | Price per 30 days | Requests/day | Requests/minute | Keys per wallet |
|---|---:|---:|---:|---:|
| Free | 0 | 5,000 | 60 | 5 |
| Builder | 19 stablecoin units | 25,000 | 300 | 10 |
| Pro | 79 stablecoin units | 250,000 | 1,200 | 25 |

Paid plan purchases are currently feature-gated by deployment configuration. The live plans endpoint indicates whether purchases are enabled and provides the active network/token configuration.

## Subscription duration

The backend accepts subscription durations of 1, 3, 6 or 12 months. A period is measured as 30 days per month.

- Renewing the same active plan extends its expiry.
- Switching to a different plan begins a new period immediately; remaining time on the prior plan is not carried forward.

## Purchase verification

When paid plans are enabled, payment is verified on-chain against the configured network, token, treasury, amount, payer and confirmation requirement. The purchase endpoint requires a transaction hash. A transaction older than 24 hours is rejected.

Never send payment until the live plans endpoint and official app display the same network, token, price and treasury details.
