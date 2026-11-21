# Developer API Reference

Asset Oracle's developer API exposes read-only data for published markets and their recorded resolution data. API-key authentication is required for the data endpoints.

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

The response is `{ "count": number, "markets": [...] }`. Each market includes `id`, `question`, `description`, `category`, `closesAt`, `resolvesAt`, `createdAt`, and a `contract` object containing `chainId`, `manager`, and `transaction`.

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

### Service information

`GET /v1`

Returns API version, network label, plan rate-limit information, a plans route and the data-endpoint list. No key required.

### Plans

`GET /plans`

Returns current network, plan availability, token details and treasury (when enabled), allowed subscription durations and plan data. No key required. Check this endpoint before purchasing or relying on plan availability or prices.

## Rate limits and response headers

Rate limits apply per API key according to your wallet's plan (see [API Keys and Plans](api-keys-and-plans.md)). Successful data responses include:

- `X-API-Plan`
- `X-RateLimit-Daily-Limit`
- `X-RateLimit-Daily-Remaining`

Minute limits apply as well. Daily allowances reset at midnight UTC. When a limit is reached, HTTP 429 is returned with a `Retry-After` header for minute limits. The error code may be `RATE_LIMITED` for minute limits or `DAILY_LIMIT` for daily limits.

## Errors

| HTTP status | Meaning |
|---|---|
| 400 | Invalid input or request format |
| 401 | API key missing (`NO_KEY`), invalid or revoked (`BAD_KEY`) |
| 404 | Market or endpoint not found |
| 409 | Conflict, such as a key limit reached or a payment already used |
| 429 | Rate limit reached |
| 503 | A service or feature is temporarily unavailable or configuration-gated |

JSON error responses include an `error` message and may include a `code` field. Handle status codes rather than assuming every request succeeds.

## Scope

These data endpoints are read-only. They are not market-creation, staking, trading or wallet-transaction endpoints.
