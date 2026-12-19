# Asset Oracle Data API (pilot)

Asset Oracle Data serves checked data to applications: crypto prices, stablecoin and regional token figures (Asset Chain tokens such as SHALOM and WNT come from our partner AssetClaw Markets), African exchange rates, real-world-asset figures, US economic releases and final football and NBA results. Every value comes with its provider, its source link, its times and a fingerprint, so you can check where it came from.

{% hint style="warning" %}
Data is a **pilot**. The feeds refresh every 1 to 24 hours while it runs on free provider plans, so do not use it for live trading or to secure funds. Faster refreshes and signed on-chain feeds come later.
{% endhint %}

## Access

- **Base URL:** `https://api-testnet.assetoracleapp.xyz/v1/data` (testnet) or `https://api.assetoracleapp.xyz/v1/data` (mainnet).
- **Authentication:** send your developer API key in the `X-API-Key` header. See [API keys and plans](api-keys-and-plans.md). Every request counts towards your plan's limits.
- **Plans (mainnet):** the free plan sees Verified African Indicators 24 hours after they are verified and 7 days of history; paid plans see them at once. CoinGecko, CoinMarketCap and ExchangeRate-API feeds are not served through the mainnet API (their licences do not allow resale); testnet serves every feed.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| GET | `/feeds` | Every feed with its latest value. Optional `group`, for example `Exchange rates`. |
| GET | `/feeds/{id}` | One feed with its latest value. |
| GET | `/feeds/{id}/history` | Past values, newest first. Optional `from` and `to` (ISO 8601; the last 7 days by default) and `limit` (up to 1000). |
| GET | `/sports/{sport}/results` | Final results of games that kicked off on one UTC date. `sport` is `football` or `nba`. Optional `date` (YYYY-MM-DD, today by default) and `competition` (for example `Serie A`). |
| GET | `/sports/{sport}/results/{matchId}` | One game's final result. |
| GET | `/indicators` | **Verified African Indicators**: official figures (reserves, NGX All-Share, inflation, policy rates, fuel prices, GDP) that at least three validators read on the publisher's own page when settling a market. Optional `since`, `limit` (up to 200) and `format=csv`. |

History endpoints also return a spreadsheet file with `format=csv`.

### Verified African Indicators

Each indicator is a number that at least three Asset Oracle validators read on the publisher's own website (the CBN,
the Nigerian Exchange, a statistics office, an energy regulator) and entered when they voted on the market about it.
It carries the market's question, its close time, the agreed value, how many validators agreed and the source links.
It is Asset Oracle's own dataset, tied to on-chain votes.

```json
{
  "marketId": "214",
  "question": "Will Nigeria's gross external reserves rise in the week ending 11 December 2026? (CBN)",
  "closedAt": "2026-12-11T15:50:00.000Z",
  "value": 45.21,
  "validatorsAgreeing": 4,
  "sources": ["https://www.cbn.gov.ng/rates/ExtReserves.html"],
  "recordedAt": "2026-12-11T18:02:41.000Z"
}
```

## Feeds

| Group | Examples (feed ID) | Provider | Refresh |
|---|---|---|---|
| Crypto prices | `btc-usd`, `eth-usd`, `bnb-usd`, `sol-usd`, `xrp-usd`, `rwa-usd`, `tart-usd` | CoinGecko | 6 hours |
| Stablecoins | `usdt-market-cap`, `cngn-market-cap`, `kesm-volume-24h`, `ghsm-market-cap` | CoinGecko | 6 hours |
| Regional tokens | `pht-market-cap`, `wkc-volume-24h`, `ocicat-market-cap` | CoinGecko | 6 hours |
| Exchange rates | `usd-ngn`, `usd-ghs`, `usd-kes`, `usd-zar`, `usd-egp`, `eur-usd`, `gbp-usd`, `gbp-ngn`; on mainnet also `usd-xof`, `usd-xaf`, `usd-mad`, `usd-ugx`, `usd-tzs`, `usd-zmw`, `usd-etb`, `usd-rwf`, `eur-ngn` | ExchangeRate-API | 12 hours |
| Tokenized stocks | `tesla-tokenized-market-cap`, `nvidia-tokenized-volume-24h` | CoinMarketCap | 6 hours |
| Tokenized treasuries | `buidl-fund-value`, `usdy-yield`, `ousg-market-cap` | RWA Pipe, CoinMarketCap | 6 hours |
| RWA | `ondo-finance-tvl`, `rwa-total-tvl`, `paxg-usd` | DeFiLlama | 1 hour |
| Asset Chain tokens | `shalom-price`, `shalom-volume-24h`, `shalom-liquidity`, `shalom-holders`, and the same for `wnt` | AssetClaw Markets | 1 hour |
| US economic releases | `us-cpi-yoy`, `us-core-cpi-yoy`, `us-unemployment-rate`, `us-nonfarm-payrolls-change`, `us-ppi-mom` | US Bureau of Labor Statistics | Daily |
| US rates and commodities | `us-10y-treasury-yield`, `us-2y-treasury-yield`, `us-fed-funds-effective-rate`, `us-fed-funds-target-upper`, `wti-crude-oil-usd`, `brent-crude-oil-usd`, `vix-volatility-index`, `us-dollar-index-broad`, `us-real-gdp-growth-quarterly` | FRED (St. Louis Fed) | 6 hours |
| IMF outlook | `imf-ng-gdp-growth`, `imf-gh-inflation`, `imf-ke-government-debt`, for Nigeria, Ghana, Kenya, South Africa (and the US for growth and inflation) | IMF World Economic Outlook | Daily |
| African economies | `ng-gdp-growth-annual`, `gh-inflation-annual`, for Nigeria, Ghana, Kenya and South Africa | World Bank | Daily |

`GET /feeds` always returns the complete, current list.

US economic releases have one value per month: `observedAt` is the first day of the month the figure is for, and the value is kept as first published (later BLS revisions are not applied).

## Sports results

| Sport | Provider | Competitions | Score | Refresh |
|---|---|---|---|---|
| `football` | football-data.org | Premier League, Championship, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie, Primeira Liga, Brasileirão, Champions League, European Championship, World Cup | Regular time (90 minutes plus stoppage). When a match goes to extra time or penalties, `finalHomeScore` and `finalAwayScore` give the final score and `decidedIn` says how it ended. | Every 2 hours |
| `nba` | API-Sports | NBA | Final, overtime included | Every 3 hours |

Only finished games are listed, and a recorded result never changes. Each result has its own `fingerprint` and `payload`, checked the same way as a feed reading.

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
| 403 | `PLAN_HISTORY_LIMIT` | Sports results older than your plan's history window. |

## Quality flags

Every feed comes with a `quality` object, so your app can decide when not to rely on a value:

| Field | Meaning |
|---|---|
| `level` | `ok` (fresh, normal market), `caution` (fresh, but see flags), `stale` (not refreshed on time) or `no_data` (no reading yet) |
| `flags` | `stale`, `thin_market`, `single_source`, `no_data` |
| `ageMinutes` | Minutes since the value was last read from its provider |
| `refreshMinutes` | How often the feed is meant to be read |
| `sources` | Independent providers behind the value (1 for every feed today) |
| `notes` | Plain-language reasons |

- **stale:** the feed has not been read for more than twice its refresh interval plus 30 minutes (for example a provider
  outage). Treat the value as old.
- **thin_market:** Regional tokens (Asset Chain tokens such as SHALOM and WNT) are priced from small pools; one trade can
  move them a lot.
- **single_source:** the value comes from one provider. Feeds with several sources will come later.

A simple rule: use `level === "ok"` for anything that moves money, and show the `notes` next to any other value.
