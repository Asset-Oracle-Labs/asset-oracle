# Asset Oracle Verify API (pilot)

Asset Oracle Verify settles questions for other applications, such as prediction markets. You send a question with a resolution rule. Asset Oracle reads the agreed data provider, its validators confirm the result, you can dispute it once, and you receive a signed final answer.

{% hint style="warning" %}
Verify is a **testnet pilot** for invited partners and is **not switched on yet**: until it is, every endpoint answers `503 VERIFY_DISABLED`. It is not available on mainnet, and its on-chain form has not been built or audited yet. Do not use pilot results to settle real funds.
{% endhint %}

## Access

- **Base URL (testnet):** `https://api-testnet.assetoracleapp.xyz/v1/verify`
- **Authentication:** send your developer API key in the `X-API-Key` header. See [API keys and plans](api-keys-and-plans.md).
- **Enrolment:** the key's wallet must be enrolled in the pilot. Write to support@assetoracleapp.xyz to join.

## How a question is settled

1. **Accepted.** You send a question. It waits until its `resolveAfter` time.
2. **Awaiting evidence.** Asset Oracle reads the provider named in your rule and works out the outcome.
3. **Voting.** Five validators review the evidence. Three matching votes propose a result. If no provider reading is available 6 hours after `resolveAfter`, validators decide from their own sources. If the votes split so that no answer can reach three, the result is `INVALID` at once. If three do not agree within 48 hours of voting opening, the result is proposed as `INVALID`, and you can still dispute it.
4. **Proposed.** The result waits out your challenge window (1 to 168 hours, 24 by default).
5. **Disputed (optional).** You may dispute once, inside the window. Validators vote again, and their decision starts a new window. If they do not decide within 7 days, the result becomes `INVALID`.
6. **Final.** The window has ended. The result will not change.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| POST | `/requests` | Send a question. |
| GET | `/requests` | List your questions. Optional `status` and `limit` (up to 100). |
| GET | `/requests/{id}` | One question, with evidence, votes, dispute and the signed result. |
| POST | `/requests/{id}/cancel` | Cancel a question that is still `ACCEPTED`. |
| POST | `/requests/{id}/dispute` | Dispute a `PROPOSED` result, once, inside its window. |
| GET | `/signer` | The address that signs results, and the signing format (`scheme: "eip712-secp256k1"`). |
| GET | `/callback-secret` | Your secret for checking callbacks. |

### Send a question

```http
POST /v1/verify/requests
X-API-Key: <your key>
Content-Type: application/json

{
  "externalId": "market-8812",
  "question": "Will Bitcoin close above $100,000 on 31 December 2026?",
  "rules": "YES if the CoinGecko BTC/USD price is at least 100000 at the observation time.",
  "category": "digital assets",
  "resolutionRule": {
    "sourceId": "coingecko",
    "query": { "coinId": "bitcoin", "vsCurrency": "usd" },
    "metric": "price_usd",
    "comparison": "AT_LEAST",
    "targetValue": 100000,
    "currency": "USD",
    "observationTime": "2026-12-31T00:00:00Z",
    "description": "YES if the approved BTC/USD source records at least $100,000."
  },
  "resolveAfter": "2026-12-31T00:30:00Z",
  "challengeWindowHours": 24,
  "callbackUrl": "https://api.example.com/oracle/callback"
}
```

- `externalId` is your own reference: letters, digits and `. _ : -`, up to 100 characters. Each one can be used once.
- `category` is one of `digital assets`, `sports`, `economics`, `rwa`, `regional`. The rule must use a provider enabled for that category, with the same checks as Asset Oracle markets.
- `resolveAfter` must be at least 10 minutes ahead and at most 400 days ahead. `observationTime` cannot be after it.
- `callbackUrl` is optional and must be a public `https` address.

The answer is `201` with the stored question. Errors use `400` (with an `issues` list), `409 DUPLICATE_EXTERNAL_ID`, `429 OPEN_LIMIT`, and `503 VERIFY_DISABLED`.

### Dispute a result

```http
POST /v1/verify/requests/{id}/dispute
{ "reason": "The exchange revised the closing price after publication.", "evidenceUrl": "https://example.com/notice" }
```

`reason` must be 10 to 1000 characters. `evidenceUrl` is optional and must be a public `https` address. The errors are `ALREADY_DISPUTED`, `NOT_DISPUTABLE` and `WINDOW_CLOSED`.

## Signed results

When a question is `PROPOSED` or `FINAL`, `GET /requests/{id}` includes an `attestation`. It is an EIP-712 signature by the Verify signer, which you can check yourself without trusting our API.

- **Domain:** `{ name: "Asset Oracle Verify", version: "1", chainId }`. The chain ID is 42421 on testnet.
- **Type:** `VerifyResult(string requestId, string externalId, string status, string outcome, bytes32 evidenceHash, uint64 proposedAt, uint64 finalizedAt)`.
- **Signer:** get it from `GET /signer`. Keep a copy, and treat a signature from any other address as invalid.
- **Scheme:** every attestation and `GET /signer` carry `scheme: "eip712-secp256k1"`. Reject any other scheme, so a
  future signing change can't be mistaken for today's.

```ts
import { verifyTypedData } from "viem";

const { attestation } = await response.json();
const valid = await verifyTypedData({
  address: TRUSTED_SIGNER,               // from GET /v1/verify/signer, stored on your side
  domain: attestation.domain,
  types: {
    VerifyResult: [
      { name: "requestId", type: "string" }, { name: "externalId", type: "string" },
      { name: "status", type: "string" }, { name: "outcome", type: "string" },
      { name: "evidenceHash", type: "bytes32" }, { name: "proposedAt", type: "uint64" },
      { name: "finalizedAt", type: "uint64" },
    ],
  },
  primaryType: "VerifyResult",
  message: { ...attestation.message, proposedAt: BigInt(attestation.message.proposedAt), finalizedAt: BigInt(attestation.message.finalizedAt) },
  signature: attestation.signature,
});
```

Only settle on a result whose `status` is `FINAL`. A `PROPOSED` result can still change if it is disputed.

`evidenceHash` is the fingerprint of the evidence the result rests on. When validators agree with the provider reading, it equals `evidence.evidenceHash`, and `evidence.payload` is the exact text that was hashed (keccak256), so you can recompute it.

## Callbacks

If you set `callbackUrl`, Asset Oracle sends a `POST` when a result is proposed, disputed or final. The `X-Asset-Oracle-Event` header is `result.proposed`, `result.disputed` or `result.final`. The body is `{ event, sentAt, request, attestation }`.

Every callback is signed: `X-Asset-Oracle-Signature: t=<unix seconds>,v1=<hex>`. Here `v1` is the HMAC-SHA256 of `` `${t}.${rawBody}` `` under your callback secret, which you get from `GET /callback-secret`.

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

function isGenuine(secret: string, header: string, rawBody: string): boolean {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(parts.v1 ?? "", "hex");
  return given.length === expected.length && timingSafeEqual(expected, given);
}
```

- Answer with any `2xx` status within 10 seconds. Anything else counts as a failure.
- A failed callback is retried after 1 minute, 5 minutes, 15 minutes, 1 hour, 6 hours and 24 hours, then given up.
- Callbacks can arrive more than once, or out of order. Use `event`, the request's `status`, and the signed result to decide what to do.
- Redirects are not followed. Callbacks are only sent to addresses that resolve to public IP addresses.
- Callbacks are a convenience. `GET /requests/{id}` is always the source of truth.

## Limits during the pilot

- Up to 100 open questions per partner (configurable per pilot).
- Testnet only.
- Results in this pilot API are settled off-chain by Asset Oracle's validators. The on-chain Verify contract is live on testnet and mainnet for Asset Oracle Markets; it has not yet been independently audited, and opening it to partner contracts waits for that review.
