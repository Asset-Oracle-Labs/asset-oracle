# Developer API

Asset Oracle provides a versioned API for published-market data.

## Scope

The public developer API is intended to provide read-only access to published markets, market details, results and evidence associated with results.

## Authentication

API requests use an API key supplied in the `X-API-Key` header.

## API endpoints

The current API overview identifies:

- `GET /v1/markets?category=&limit=`
- `GET /v1/markets/:id`
- `GET /v1/markets/:id/result`

The API's network, plans, limits and endpoint overview are available from the version endpoint. The plans endpoint describes current plan information.

## API plans

The current code defines Free, Builder and Pro plans. Limits and pricing may be changed; consult the live plans endpoint before relying on fixed numbers.

## Network and base URL

The API is deployment-specific. Use the API base URL supplied by the official application or current developer information. Do not assume a testnet API URL is valid for mainnet.

## API reference status

A full request/response reference with examples, schemas, error codes and pagination details should be published only after verifying each route against the current implementation. This page is a starting overview.
