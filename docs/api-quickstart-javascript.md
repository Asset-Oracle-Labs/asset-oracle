# JavaScript Quickstart

This guide shows how to request published-market data from Asset Oracle using Node.js and the built-in fetch API.

## Requirements

- Node.js with global `fetch` support (Node.js 18+).
- An Asset Oracle API base URL.
- An API key.

## Configure environment variables

Set the base URL and API key in your shell or a local environment file that is not committed:

```bash
ASSET_ORACLE_API="https://YOUR-API-BASE"
ASSET_ORACLE_API_KEY="YOUR_API_KEY"
```

## Fetch published markets

```js
const baseUrl = process.env.ASSET_ORACLE_API;
const apiKey = process.env.ASSET_ORACLE_API_KEY;

if (!baseUrl || !apiKey) {
  throw new Error("Set ASSET_ORACLE_API and ASSET_ORACLE_API_KEY");
}

const response = await fetch(`${baseUrl}/v1/markets?limit=20`, {
  headers: { "X-API-Key": apiKey },
});

if (!response.ok) {
  throw new Error(`Asset Oracle API returned HTTP ${response.status}`);
}

const data = await response.json();
console.log(data.markets);
```

## Fetch a market

```js
const marketId = "123";
const response = await fetch(`${baseUrl}/v1/markets/${marketId}`, {
  headers: { "X-API-Key": apiKey },
});
if (!response.ok) throw new Error(`HTTP ${response.status}`);
const market = await response.json();
console.log(market);
```

## Fetch resolution information

```js
const response = await fetch(`${baseUrl}/v1/markets/${marketId}/result`, {
  headers: { "X-API-Key": apiKey },
});
if (!response.ok) throw new Error(`HTTP ${response.status}`);
const result = await response.json();
console.log(result);
```

## Production recommendations

- Keep the API key on a server, not in a client-side application bundle.
- Handle non-2xx HTTP responses and rate limits.
- Cache data when appropriate for your application.
- Treat evidence and validator records as information to inspect, not a guarantee that external source data is correct.
- Confirm the network and API base URL for your deployment.
