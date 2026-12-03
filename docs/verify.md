# Asset Oracle Verify

> **Status:** the Asset Oracle Verify contract is live on the Enugu testnet (`0x0AA49939B48639A34b78514f330B1CCFb2510290`), where it decides results for Asset Oracle Markets V5, and deployed on mainnet (`0x825Ee6844C4Ee1180f184a706cBE6fdfd950B75E`), where it starts deciding results at launch. Partner access is not open yet: a pilot API for invited partners is built but not switched on; see [Verify API (pilot)](verify-api.md). Details may change before launch.

Asset Oracle Verify will provide outcome verification for other prediction markets and applications. Instead of building their own resolution process, partners send their questions to Asset Oracle and receive a verified result.

## How it is intended to work

1. **Request:** a partner submits a question, its resolution rules, the evidence source and a deadline.
2. **Evidence:** Asset Oracle collects evidence from the specified sources.
3. **Validation:** five independent validators review the evidence and vote; three matching votes decide the outcome.
4. **Challenge period:** the proposed outcome can be challenged before it becomes final.
5. **Result:** the verified outcome (YES, NO or INVALID) is returned to the partner.

This is the same process that resolves Asset Oracle Markets today; see [Resolution and Evidence](resolution.md).

## Planned rollout

- **Pilot:** requests and results exchanged through an API with selected partners, with signed results and signed callbacks. See [Asset Oracle Verify API (pilot)](verify-api.md).
- **On-chain:** the Verify contract (live on testnet) accepts questions from approved requester contracts, which can read the result directly. Opening it to partner contracts is subject to an independent security review.

## Become a pilot partner

If you operate a prediction market or an application that needs verified outcomes, contact us at [support@assetoracleapp.xyz](mailto:support@assetoracleapp.xyz?subject=Asset%20Oracle%20Verify%20pilot).
