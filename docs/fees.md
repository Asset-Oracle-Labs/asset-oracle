# Fees

Always check the network and the transaction preview before staking or submitting a proposal.

The rules below are those of **Asset Oracle Markets V5**, which runs on testnet now (with test USDC) and will run on
mainnet (with USDT). Quick Rounds have their own, simpler fee: see [Quick Rounds](quick-rounds.md#payouts).

## Market fees (Markets V5)

- **Trading fee:** 1% of the stake, charged in addition to the stake and rounded up. It is held while the market is
  open.
- **Trading-fee refund:** if a market closes without enough stakes on both YES and NO (testnet: at least 5 USDC on
  each side), it becomes refundable and everyone gets their stake **and** trading fee back. The same applies if the
  market is cancelled while open.
- **Trading-fee release:** when a market closes with both sides, the held trading fees go to the treasury. From then
  on the trading fee is not refundable, even if the market later ends as INVALID or becomes refundable; only the stake
  is returned in those cases.
- **Settlement fee:** 10% of the winners' **profit** only (the losing side's pool), fixed when the market is created.
  Every winner gets the full stake back plus 90% of their share of the losing pool. Example: you stake 2 USDT on YES,
  YES wins, and your share of the NO pool is 1 USDT; you receive 2 + 0.9 = 2.9 USDT.
- **Settlement-fee split:** 15% goes to the validators who decided the result, 85% to the treasury.
- **INVALID result:** everyone gets their stake back and no settlement fee is charged. The trading fee has already
  been released and is not refunded.
- **Dispute deposit:** set per market (testnet: 5 USDC). Returned if the result changes or the dispute times out;
  otherwise it goes to the treasury. See [Disputes](disputes.md).

The market's on-chain settings govern. Always check the amounts shown before you confirm.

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
