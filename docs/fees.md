# Fees

Asset Oracle fees depend on the network and the deployed contract version. Always check the network and transaction preview before staking or submitting a proposal.

## Mainnet market fees (Market Manager V4)

- **Trading fee:** 1% of the stake, charged in addition to the stake. The fee is rounded up and held while the market is open.
- **Trading-fee refund:** If a market closes without qualifying stakes on both YES and NO sides, the market becomes refundable and participants receive their stake and trading fee back.
- **Trading-fee release:** When a market closes with both sides meeting any configured minimum, the held trading fees are credited to the treasury.
- **Settlement fee:** The contract's configured settlement fee is snapshotted when the market is created. The deployed V4 default is 10%, subject to the contract's cap and market-specific configuration. It is taken from the market pool during settlement and capped by the losing-side pool.
- **Settlement-fee allocation:** 15% of the settlement fee is allocated to the deciding validators; the remaining 85% goes to the treasury. Validator rewards are credited to the wallets that cast the deciding votes.

The market's contract version and on-chain configuration govern; these details should not be assumed to apply to older versions.

## Manual proposal fees

Submitting a manual proposal may require a fixed fee of 10 tokens in the network's configured fee token. On testnet, the escrow uses 10 USDC (6 decimals). On mainnet, the escrow contract derives its fee as 10 whole tokens using the configured token's decimals (USDT deployment). The fee is held in escrow:

- Approved proposal: released to Treasury.
- Rejected proposal: refunded to the original payer.
- No reviewer decision before the escrow timeout: the payer can reclaim the fee, where supported by the deployed escrow.

Payment does not guarantee approval or publication. Confirm the token, network and amount shown before payment.

## Developer API plans

Developer API plan prices and limits are shown in the API plan endpoint and interface. Verify current prices, supported durations and payment requirements before purchasing.

## Network gas

Transactions also require the network's native gas token. Gas is paid to the blockchain network, not necessarily to Asset Oracle.
