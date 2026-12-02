# API Examples and OpenAPI

Runnable examples for the Asset Oracle API in curl, JavaScript and Python, and the machine-readable description you can
import into your tools. Using the API means accepting the [API Terms of Use](api-terms.md).

## Before you start

- **Base URL:** `https://api-testnet.assetoracleapp.xyz` (testnet, free) or `https://api.assetoracleapp.xyz` (mainnet).
- **Key:** create one on the [Developers page](https://assetoracleapp.xyz/developers). Keep it on your server: the API
  does not accept browser requests from other websites, so a key never ends up in a web page.

```bash
export ASSET_ORACLE_API="https://api-testnet.assetoracleapp.xyz"
export ASSET_ORACLE_API_KEY="ao_..."
```

## OpenAPI (Postman, Insomnia, client generators)

The full description is served by the API itself, no key needed:

```
https://api-testnet.assetoracleapp.xyz/openapi.json
```

- **Postman:** Import → Link → paste the address above. Set the collection's API key auth to header `X-API-Key`.
- **Insomnia:** Create → Import → From URL.
- **Clients:** any OpenAPI 3.1 generator, for example `npx @openapitools/openapi-generator-cli generate -i <address> -g typescript-fetch -o client`.

## curl

```bash
# Your key, plan and today's usage
curl -s "$ASSET_ORACLE_API/v1/me" -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# Ten published sports markets
curl -s "$ASSET_ORACLE_API/v1/markets?category=sports&limit=10" -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# A market's result, the evidence behind it and the validators' votes
curl -s "$ASSET_ORACLE_API/v1/markets/12/result" -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# Regional token feeds (SHALOM, WNT and others) with their latest values
curl -s "$ASSET_ORACLE_API/v1/data/feeds?group=Regional%20tokens" -H "X-API-Key: $ASSET_ORACLE_API_KEY"

# One feed's last day of readings
curl -s "$ASSET_ORACLE_API/v1/data/feeds/btc-usd/history?limit=48" -H "X-API-Key: $ASSET_ORACLE_API_KEY"
```

## JavaScript (Node.js 18+)

A small client that retries politely on 429 and server errors:

```js
const API = process.env.ASSET_ORACLE_API.replace(/\/$/, "");
const KEY = process.env.ASSET_ORACLE_API_KEY;

async function get(path) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(API + path, { headers: { "X-API-Key": KEY } });
    if (response.status === 429 || response.status >= 500) {
      // Wait as long as the API asks (minute limit), otherwise back off 1, 2, 4 seconds.
      const wait = Number(response.headers.get("retry-after")) || 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      continue;
    }
    const body = await response.json();
    if (!response.ok) throw new Error(`${response.status} ${body.code}: ${body.error}`);
    return body;
  }
  throw new Error("Gave up after retries");
}

const me = await get("/v1/me");
console.log(`Plan ${me.plan.label}: ${me.usage.today}/${me.plan.perDay} today`);

const { markets } = await get("/v1/markets?limit=5");
for (const market of markets) console.log(`#${market.id} ${market.question} (closes ${market.closesAt})`);

const { feeds } = await get("/v1/data/feeds?group=Regional%20tokens");
for (const feed of feeds) console.log(`${feed.name}: ${feed.latest?.value ?? "-"} ${feed.unit}`);
```

## Python 3

```python
import os, time, requests

API = os.environ["ASSET_ORACLE_API"].rstrip("/")
KEY = os.environ["ASSET_ORACLE_API_KEY"]
session = requests.Session()
session.headers["X-API-Key"] = KEY

def get(path):
    for attempt in range(4):
        response = session.get(API + path, timeout=20)
        if response.status_code == 429 or response.status_code >= 500:
            time.sleep(int(response.headers.get("Retry-After", 2 ** attempt)))
            continue
        body = response.json()
        if not response.ok:
            raise RuntimeError(f"{response.status_code} {body.get('code')}: {body.get('error')}")
        return body
    raise RuntimeError("Gave up after retries")

me = get("/v1/me")
print(f"Plan {me['plan']['label']}: {me['usage']['today']}/{me['plan']['perDay']} today")

result = get("/v1/markets/12/result")
print(result["status"], result["evidence"] and result["evidence"]["proposedOutcome"])
```

## Checking a data value yourself

Every reading carries a `payload` (the exact text that was signed off) and its `fingerprint` (keccak-256 of the
payload). Rebuilding the hash proves the value was not changed after it was recorded:

```js
import { keccak256, toBytes } from "viem";
const { latest } = await get("/v1/data/feeds/btc-usd");
console.log(keccak256(toBytes(latest.payload)) === latest.fingerprint); // true
```

## Good habits

- Cache responses for 15 to 60 seconds; feed values change at most every few minutes.
- Read `RateLimit-Remaining` and `X-RateLimit-Daily-Remaining` before a burst of requests.
- A market result is final only when its `status` is `FINALIZED`.
- Show "Data: Asset Oracle" with a link to [assetoracleapp.xyz](https://assetoracleapp.xyz) where it fits.
