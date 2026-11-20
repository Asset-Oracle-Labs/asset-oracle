# Developer API Reference

Asset Oracle's developer API exposes read-only data for published markets and their resolution records. The API is versioned and uses API keys.

## Base URL

Use the API base URL displayed by the official Asset Oracle app or API deployment. Testnet and mainnet services are separate. Do not assume one base URL serves both networks.

Append the endpoint paths below to your base URL.

## Authentication

Send your API key in the `X-API-Key` header:

```http
X-API-Key: YOUR_API_KEY
```

## Endpoints

### List published markets

`GET /v1/markets`

Query parameters:

| Parameter | Type | Details |
|---|---|---|
| `category` | string | Optional category filter. The server normalizes it to lowercase. |
| `limit` | integer | Optional; defaults to 50 and is bounded from 1 to 100. |

Example:

```bash
curl -G "$ASSET_ORACLE_API/v1/markets" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY" \
  --data-urlencode "limit=20"
```

The response contains `count` and a `markets` array. Each market includes `id`, `question`, `description`, `category`, `closesAt`, `resolvesAt`, `createdAt`, and a `contract` object containing `chainId`, `manager`, and `transaction`.

### Get a market

`GET /v1/markets/:id`

The ID must be a positive integer string. The response is the market object described above. Unknown markets return HTTP 404.

```bash
curl "$ASSET_ORACLE_API/v1/markets/123" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

### Get market result and verification details

`GET /v1/markets/:id/result`

This endpoint returns evidence and recorded validator source/outcome records for a published market. An optional `manager` query parameter can scope the result to a specific market-manager contract when market IDs have restarted across contract deployments.

Possible statuses include:

- `AWAITING_EVIDENCE` — a resolution recommendation is not yet available.
- `AWAITING_FINALIZATION` — evidence/recommendation data is available, but finalization has not been recorded.
- `FINALIZED` — a finalization transaction is recorded.

When evidence is available, the response includes an evidence object with provider, source URL, retrieval timestamp, metric, observed value, comparison, target value, proposed outcome and evidence hash; validator records; and finalization transaction details when available.

```bash
curl "$ASSET_ORACLE_API/v1/markets/123/result" \
  -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# Optional contract scope:
# curl "$ASSET_ORACLE_API/v1/markets/123/result?manager=0x..." -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

### Version and service information

`GET /v1`

Returns the API version, network label, authentication guidance, configured plan limits, a plans route and the endpoint list.

### Plans

`GET /plans`

Returns the current network, plan availability, token and treasury information when enabled, allowed subscription durations, and plan data. Check this endpoint before purchasing or relying on current pricing/limits.

## Response and error handling

The API uses JSON. Handle HTTP status codes rather than assuming every response is successful.

| HTTP status | Meaning in common API flows |
|---|---|
| 400 | Invalid input or request format |
| 401 | API key missing/invalid or wallet session not authenticated (for key-management routes) |
| 404 | Resource or endpoint not found |
| 429 | Rate limit reached |
| 503 | A service or feature is temporarily unavailable/configuration-gated |

Error payloads generally include an `error` message. Specific responses can include additional fields.

## Limits

Limits depend on the API plan and network deployment. Read `GET /v1` and `GET /plans` for current values. The implementation caps market-list requests at 100 records per request.

## Scope

The data endpoints are read-only. They are not trading, market creation, or wallet transaction endpoints.
