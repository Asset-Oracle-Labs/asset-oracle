# Fees

Asset Oracle fees depend on the network and the deployed contract version. Always check the network and transaction preview before staking or submitting a proposal.

The sections below describe **Mainnet Market Manager V4**. The Enugu testnet runs V3, which handles trading fees and one-sided markets differently; see [Testnet market rules](testnet-setup.md#testnet-market-rules-market-manager-v3).

## Mainnet market fees (Market Manager V4)

- **Trading fee:** 1% of the stake, charged in addition to the stake. The fee is rounded up and held while the market is open.
- **Trading-fee refund:** If a market closes without qualifying stakes on both YES and NO sides, the market becomes refundable and participants receive their stake and trading fee back. The same applies if the market is cancelled while open.
- **Trading-fee release:** When a market closes with both sides meeting any configured minimum, the held trading fees are credited to the treasury. From that point the trading fee is not refundable, even if the market later becomes refundable because validators did not resolve it or decide a dispute in time; in those cases only the stake is returned.
- **Settlement fee:** The contract's configured settlement fee is snapshotted when the market is created. The default is 10%, which is also the contract's maximum. On Markets V5 it is charged **only on the winners' profit**: 10% of the losing side's pool, which is what the winners gain. Every winner gets the full stake back plus 90% of their share of the profit. Example: you stake 2 USDT on YES, YES wins, and your share of the NO pool is 1 USDT; you receive 2 + 0.9 = 2.9 USDT.
- **Settlement-fee allocation:** 15% of the settlement fee is allocated to the deciding validators; the remaining 85% goes to the treasury. Validator rewards are credited to the wallets that cast the deciding votes.
- **INVALID outcome:** If a market is finalized as INVALID, each participant receives their stake back and no settlement fee is charged. The trading fee has already been released and is not refunded.

The market's contract version and on-chain configuration govern; these details should not be assumed to apply to older versions.

## Manual proposal fees

Submitting a manual proposal may require a fixed fee of 10 tokens in the network's configured fee token. On testnet, the fee is 10 USDC (6 decimals). On mainnet, the escrow contract derives its fee as 10 whole tokens using the configured token's decimals (USDT deployment). The fee is held in escrow:

- Approved proposal: released to Treasury.
- Rejected proposal: refunded to the original payer.
- No reviewer decision within **14 days** of payment: the original payer can reclaim the full fee from the escrow contract.

Payment does not guarantee approval or publication. Confirm the token, network and amount shown before payment.

## Developer API plans

Developer API plan prices and limits are shown in the API plan endpoint and interface. Verify current prices, supported durations and payment requirements before purchasing. See [API Keys and Plans](api-keys-and-plans.md).

## Network gas

Transactions also require the network's native gas token. Gas is paid to the blockchain network, not necessarily to Asset Oracle.
