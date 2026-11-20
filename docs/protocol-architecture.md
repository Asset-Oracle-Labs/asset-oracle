# Protocol Architecture

Asset Oracle connects market participants, external information, evidence review and on-chain market settlement.

## At a glance

```mermaid
flowchart TD
    A[Market question and criteria] --> B[Market proposal and review]
    B --> C[Published YES / NO market]
    C --> D[Participants stake]
    D --> E[Market closes]
    E --> F[Evidence and outcome review]
    F --> G[On-chain finalization]
    G --> H[Participants claim settlement]
```

## Market publication

Markets are defined with a question, category, timing and resolution criteria. Proposals undergo the applicable review and publication process. Published markets are represented on-chain and are available through the public application and developer data endpoints.

## Participation and escrow

Participants choose YES or NO and stake supported tokens under the market's on-chain rules. Funds are managed by the market contract, not by the documentation portal or API.

## Evidence and outcome review

Resolution relies on market-specific criteria and relevant evidence. Evidence records may include source references, retrieval timestamps, observed data and hashes. Evidence records and validator submissions are distinct: a source or hash is not by itself proof that the source is truthful.

## On-chain settlement

Finalization records the market outcome on-chain. Participants use the contract's settlement and claim mechanisms according to the market's status and contract rules.

## Contract-version differences

The backend repository maintains distinct contract versions for testnet and mainnet preparation. The exact market creation, resolution vote thresholds, challenge/dispute requirements, fee handling and refund paths are contract-version-specific. This overview is conceptual; consult the verified deployment and the contract version actually used by the market before relying on a particular rule. Do not assume the testnet contract's behavior is identical to a mainnet-ready contract version.

## Important limitations

- Market outcomes depend on the criteria and information sources specified for each market.
- Evidence systems can be delayed, incomplete or unavailable.
- The API provides data; it does not replace on-chain verification.
- Confirm the network and contract details using official sources before transacting.
