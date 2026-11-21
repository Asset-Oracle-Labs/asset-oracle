# Developer API

Asset Oracle exposes read-only data for published markets and recorded resolution information. API access requires a key.

## Available endpoints

- `GET /v1/markets?category=&limit=` — list published markets.
- `GET /v1/markets/:id` — retrieve a published market by on-chain ID.
- `GET /v1/markets/:id/result` — retrieve resolution evidence, validator records and finalization details where available.

## Authentication

Send the API key in the `X-API-Key` header. The API also accepts `Authorization: Bearer YOUR_API_KEY`.

Do not expose keys in browser bundles or public repositories.

## Plans and limits

Free, Builder and Pro plan definitions are in the backend. Prices, limits and purchase availability can vary by deployment. Query `GET /plans` for current network, token, Treasury, plan, limits and duration details before purchasing. Paid plan purchases may be disabled by deployment configuration.

## Network and base URL

Testnet and mainnet deployments are separate. Use the API base URL provided by the official app for the network you intend to query.

See the [API Reference](api-reference.md), [API Keys and Plans](api-keys-and-plans.md), and [JavaScript Quickstart](api-quickstart-javascript.md) for detailed instructions.
