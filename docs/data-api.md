# Data API (pilot)

Asset Oracle Data serves checked data to applications: crypto prices, stablecoin and Asset Chain token figures, African exchange rates and real-world-asset figures. Every value comes with its provider, its source link, its times and a fingerprint, so you can check where it came from.

{% hint style="warning" %}
Data is a **pilot**. The feeds refresh every 1 to 12 hours while it runs on free provider plans, so do not use it for live trading or to secure funds. Faster refreshes and signed on-chain feeds come later.
{% endhint %}

## Access

- **Base URL:** `https://api-testnet.assetoracleapp.xyz/v1/data` (testnet) or `https://api.assetoracleapp.xyz/v1/data` (mainnet).
- **Authentication:** send your developer API key in the `X-API-Key` header. See [API keys and plans](api-keys-and-plans.md). Every request counts towards your plan's limits.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| GET | `/feeds` | Every feed with its latest value. Optional `group`, for example `Exchange rates`. |
| GET | `/feeds/{id}` | One feed with its latest value. |
| GET | `/feeds/{id}/history` | Past values, newest first. Optional `from` and `to` (ISO 8601; the last 7 days by default) and `limit` (up to 1000). |

## Feeds

| Group | Examples (feed ID) | Provider | Refresh |
|---|---|---|---|
| Crypto prices | `btc-usd`, `eth-usd`, `bnb-usd`, `sol-usd`, `xrp-usd`, `rwa-usd`, `tart-usd` | CoinGecko | 6 hours |
| Stablecoins | `usdt-market-cap`, `cngn-market-cap`, `kesm-volume-24h`, `ghsm-market-cap` | CoinGecko | 6 hours |
| Asset Chain and regional tokens | `pht-market-cap`, `wkc-volume-24h`, `ocicat-market-cap` | CoinGecko | 6 hours |
| Exchange rates | `usd-ngn`, `usd-ghs`, `usd-kes`, `usd-zar`, `usd-egp`, `eur-usd`, `gbp-usd`, `gbp-ngn` | ExchangeRate-API | 12 hours |
| Tokenized stocks | `tesla-tokenized-market-cap`, `nvidia-tokenized-volume-24h` | CoinMarketCap | 6 hours |
| Tokenized treasuries | `buidl-fund-value`, `usdy-yield`, `ousg-market-cap` | RWA Pipe, CoinMarketCap | 6 hours |
| RWA | `ondo-finance-tvl`, `rwa-total-tvl`, `paxg-usd` | DeFiLlama | 1 hour |

`GET /feeds` always returns the complete, current list.

## A reading

```json
{
  "id": "usd-ngn",
  "name": "USD to NGN exchange rate",
  "group": "Exchange rates",
  "unit": "NGN",
  "provider": "exchangerate",
  "latest": {
    "value": 1532.4,
    "unit": "NGN",
    "observedAt": "2026-12-01T11:59:00.000Z",
    "retrievedAt": "2026-12-01T12:00:02.114Z",
    "provider": "exchangerate",
    "sourceUrl": "https://v6.exchangerate-api.com/v6/[REDACTED]/latest/USD",
    "contentHash": "9f2c…",
    "fingerprint": "0x7a41…",
    "payload": "{\"format\":\"asset-oracle-data-v1\",…}"
  }
}
```

The values above are illustrative. `latest` is `null` until a feed has been read for the first time.

## Checking a value

`fingerprint` is the keccak-256 hash of `payload`, and `payload` holds the feed, value, unit, provider, source link, both times and `contentHash` (the SHA-256 of the provider's raw answer). To check a reading, hash `payload` yourself and compare the result with `fingerprint`:

```js
import { keccak256, toBytes } from "viem";
const ok = keccak256(toBytes(reading.payload)) === reading.fingerprint;
```

## Errors

| Status | Code | Meaning |
|---|---|---|
| 400 | `INVALID_REQUEST` | A query value is not valid, for example a bad date. |
| 401 | `NO_KEY` or `BAD_KEY` | The API key is missing, wrong or revoked. |
| 404 | `NOT_FOUND` | No feed has that ID. |
| 429 | `RATE_LIMITED` or `DAILY_LIMIT` | Your plan's limit was reached. |
