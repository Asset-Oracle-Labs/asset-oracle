# Developer API Reference

Asset Oracle's developer API exposes read-only data for published markets and their recorded resolution data. API-key authentication is required for the data endpoints.

Machine-readable description: [`/openapi.json`](api-examples.md#openapi-postman-insomnia-client-generators) (OpenAPI 3.1). Examples in curl, JavaScript and Python: [API Examples](api-examples.md).

## Base URL

| Network | Base URL |
|---|---|
| Asset Chain Mainnet | `https://api.assetoracleapp.xyz` |
| Asset Chain Enugu Testnet | `https://api-testnet.assetoracleapp.xyz` |

Testnet and mainnet deployments are separate; do not assume one base URL serves both networks. Append the endpoint paths below to your base URL.

## Authentication

Send your key in either supported form:

```http
X-API-Key: YOUR_API_KEY
```

or

```http
Authorization: Bearer YOUR_API_KEY
```

## Endpoints

### List published markets

`GET /v1/markets`

| Parameter | Type | Details |
|---|---|---|
| `category` | string | Optional category filter, case-insensitive. One of `digital assets` (alias `crypto`), `sports`, `economics`, `rwa`, `regional`. |
| `limit` | integer | Optional; defaults to 50 and is clamped between 1 and 100. |

```bash
curl -G "$ASSET_ORACLE_API/v1/markets" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY" \
  --data-urlencode "category=digital assets" \
  --data-urlencode "limit=20"
```

The response is `{ "count": number, "markets": [...] }`. Each market includes `id`, `question`, `description`, `category`, `closesAt`, `resolvesAt`, `createdAt`, a `contract` object containing `chainId`, `manager`, and `transaction`, and:

- `crowd`: the crowd's view, read from the market's pools on Asset Chain: `probabilityYes` (0 to 1, or `null` before anyone stakes), `yesPool`, `noPool`, `totalStaked` (in the stablecoin's smallest unit, as strings).
- `result`: `YES`, `NO`, `INVALID`, `REFUNDED` or `CANCELLED` once final; `null` while the market runs.

On the free plan (mainnet), `crowd` for a running market is the odds as they were an hour earlier, and the response
includes `"crowdDelayMinutes": 60`. A market opened in the last hour shows `crowd: null` until then.

### Get a market

`GET /v1/markets/:id`

The ID must be a positive integer string. A successful response is the market object described above. Invalid IDs return HTTP 400; unknown markets return HTTP 404.

```bash
curl "$ASSET_ORACLE_API/v1/markets/123" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

### Get market resolution information

`GET /v1/markets/:id/result`

Returns resolution evidence and recorded validator source/outcome records, when available. If no evidence recommendation has been recorded, the response status is `AWAITING_EVIDENCE` with `evidence: null`. Otherwise the status is `AWAITING_FINALIZATION` until a finalization transaction is recorded, then `FINALIZED`.

The evidence object includes the provider, source URL, retrieval timestamp, metric, observed value, comparison, target value, proposed outcome and evidence hash. When present, validator records include validator address, outcome (`YES`, `NO` or `INVALID`), source URL, transaction and timestamp. Finalization details are provided when recorded.

Market IDs may restart across contract deployments. An optional `manager` query parameter scopes the request to a specific manager contract:

```bash
curl "$ASSET_ORACLE_API/v1/markets/123/result" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# Optional manager scope:
# curl "$ASSET_ORACLE_API/v1/markets/123/result?manager=0x..." -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

### Crowd odds history

`GET /v1/markets/:id/odds/history`

| Parameter | Type | Details |
|---|---|---|
| `from`, `to` | ISO 8601 date | Optional; defaults to the last 7 days. |
| `limit` | integer | Optional; defaults to 500, at most 1,000. |
| `format` | string | Optional; `csv` returns a CSV file. |

Returns `{ "id", "question", "from", "to", "count", "points": [{ "at", "probabilityYes", "yesPool", "noPool" }] }`.
Points are recorded hourly while the market is open, on mainnet. On the free plan the newest hour is left out and
history starts 7 days back (Starter: 90 days).

### Settled market outcomes

`GET /v1/outcomes`

| Parameter | Type | Details |
|---|---|---|
| `since` | ISO 8601 date | Optional; markets closed since then; defaults to the last 30 days. |
| `limit` | integer | Optional; defaults to 50, at most 100. |

Returns `{ "contract", "since", "count", "outcomes": [...] }`, newest first. Each outcome has `id`, `question`,
`category`, `closedAt`, `settledAt`, `result`, `crowd` (the final pools) and `evidence` (provider, source URL,
observed value, evidence hash) when recorded. Markets leave the website 30 days after they are decided, but their
results stay available here.

### Release calendar

`GET /v1/calendar?days=90`

Upcoming official releases (central-bank decisions, inflation, reserves and others), from 1 to 366 days ahead
(default 90): `{ "days", "count", "releases": [{ "event", "at", "period", "source", "note"? }] }`.

### Your key, plan and usage

`GET /v1/me`

Returns the calling key (prefix, label, wallet, creation time, the API Terms version it was created under), its plan
(per-minute and per-day limits) and today's usage, this request included. Useful for a status line in your app or to
check a key before going live.

```bash
curl "$ASSET_ORACLE_API/v1/me" -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

### Service information

`GET /v1`

Returns API version, network label, plan rate-limit information, a plans route and the data-endpoint list. No key required.

### Plans

`GET /plans`

Returns current network, plan availability, token details and treasury (when enabled), allowed subscription durations and plan data. No key required. Check this endpoint before purchasing or relying on plan availability or prices.

## Rate limits and response headers

Rate limits apply per API key according to your wallet's plan (see [API Keys and Plans](api-keys-and-plans.md)). Successful data responses include:

- `X-API-Plan`
- `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`: this minute's limit, what is left, and seconds until it resets
- `X-RateLimit-Daily-Limit`, `X-RateLimit-Daily-Remaining`: today's allowance (UTC day)

When a limit is reached, HTTP 429 is returned: `RATE_LIMITED` with a `Retry-After` header for the minute limit, or
`DAILY_LIMIT` for the daily allowance (it resets at midnight UTC). A request refused for the minute limit does not count
towards the day. Back off on 429 and 5xx: wait `Retry-After` seconds, then double the wait on each further failure.

**Cache where you can.** Feed values change at most every few minutes and market results rarely; caching responses for
15 to 60 seconds keeps you well inside your limits.

## Errors

| HTTP status | Meaning |
|---|---|
| 400 | Invalid input or request format |
| 401 | API key missing (`NO_KEY`), invalid or revoked (`BAD_KEY`) |
| 404 | Market or endpoint not found |
| 409 | Conflict, such as a key limit reached or a payment already used |
| 429 | Rate limit reached |
| 503 | A service or feature is temporarily unavailable or configuration-gated |

Errors look like `{ "error": "…", "code": "…", "docs": "https://docs.assetoracleapp.xyz/developers/api-reference" }`. Handle
status codes rather than assuming every request succeeds.

**Keys belong on your server.** Browser requests from other websites are not allowed (CORS), so a key is never exposed
in a web page. Call the API from your backend and pass the results to your front end.

## Scope

These data endpoints are read-only. They are not market-creation, staking, trading or wallet-transaction endpoints.
