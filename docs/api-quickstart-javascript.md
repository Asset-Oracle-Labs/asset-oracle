# JavaScript Quickstart

Use Node.js to retrieve published-market data from Asset Oracle. This guide uses the built-in `fetch` API.

## Requirements

- Node.js 18 or later.
- The API base URL for your deployment/network.
- An API key.

## Configure environment variables

Set these in your shell or a local environment file that is not committed:

```bash
ASSET_ORACLE_API="https://YOUR-API-BASE"
ASSET_ORACLE_API_KEY="YOUR_API_KEY"
```

## Fetch published markets

```js
const baseUrl = process.env.ASSET_ORACLE_API?.replace(/\/$/, "");
const apiKey = process.env.ASSET_ORACLE_API_KEY;

if (!baseUrl || !apiKey) {
  throw new Error("Set ASSET_ORACLE_API and ASSET_ORACLE_API_KEY");
}

async function assetOracleRequest(path) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { "X-API-Key": apiKey },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Asset Oracle API HTTP ${response.status}: ${body}`);
  }

  return response.json();
}

const data = await assetOracleRequest("/v1/markets?limit=20");
console.log(data.markets);
```

## Fetch one market

```js
const market = await assetOracleRequest("/v1/markets/123");
console.log(market);
```

## Fetch resolution information

```js
const result = await assetOracleRequest("/v1/markets/123/result");
console.log(result);
```

## Production recommendations

- Keep API keys on your server or in a secure secret store, not in a client-side bundle.
- Handle non-2xx responses and HTTP 429 rate-limit responses.
- Cache data where appropriate and avoid unnecessary polling.
- Treat evidence and validator records as records to inspect, not a guarantee that external source data is correct.
- Confirm the deployment's network and API base URL before use.
- Review [API Reference](api-reference.md) for endpoint behavior and limits.
