# Our Products

Asset Oracle Labs is one company with three product lines. They share the same core: evidence collection, independent validators, a challenge period and on-chain finalization.

```mermaid
flowchart TD
    L[Asset Oracle Labs] --> M[Asset Oracle Markets]
    L --> V[Asset Oracle Verify]
    L --> D[Asset Oracle Data]
    C[Shared core: evidence, validators, challenge period, on-chain result] --- M
    C --- V
    C --- D
```

## Asset Oracle Markets — live on testnet

Our own prediction-market application. Participants take YES or NO positions on clearly defined questions; outcomes are resolved from evidence by validators and settled on-chain.

It also offers [Quick Rounds](quick-rounds.md): 5-minute up/down rounds on Bitcoin, Ethereum, Gold and Solana settled from recorded prices, which is
what testers can play on testnet now.

- App: [testnet.assetoracleapp.xyz](https://testnet.assetoracleapp.xyz)
- Start with [How Asset Oracle Markets Works](how-it-works.md)

## Asset Oracle Verify — contract live on testnet, partner service planned

Outcome verification for other prediction markets and applications. A partner submits a question with its rules and deadline; Asset Oracle collects evidence, validators decide the outcome, and the verified result is returned to the partner.

The Verify contract already decides results for Asset Oracle Markets V5 on testnet (five validators, 3 of 5 decide).
Partner access is not open yet.

- Details: [Asset Oracle Verify](verify.md)

## Asset Oracle Data — pilot

Verified data for DeFi platforms, with a focus on Asset Chain tokens and real-world assets that general-purpose oracles serve less well.

About 100 checked feeds (crypto, stablecoins, regional tokens, exchange rates, real-world assets and economic figures) refresh automatically every 1 to 24 hours and are served through the [Data API](data-api.md) with a developer key. Signed on-chain feeds come later.

- Details: [Asset Oracle Data](data.md)

## Developer API — available

Read-only access to published markets and their recorded resolution evidence. See the [Developer API Overview](developer-api.md).

> Planned products are described for information only. Features, timelines and terms may change, and nothing on this page is an offer of service.
