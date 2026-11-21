# Participating in a Market

## Before staking

- Connect an EVM-compatible wallet on the network required by the market.
- Confirm the market is published and check its on-chain status.
- Review the question, resolution criteria and closing time.
- Make sure you hold the market's accepted token and sufficient network gas.
- Review the minimum stake and any fee shown for the market.

## Taking a position

1. Open the market.
2. Select **YES** or **NO**.
3. Enter the stake amount.
4. Review the trading fee and total amount due.
5. Review any token-approval request and transaction details.
6. Confirm the transaction in your wallet.
7. Verify the transaction and position after it confirms.

On Mainnet Market Manager V4, the 1% trading fee is charged **in addition to** the stake and rounded up. The approval and stake transaction must cover the stake plus fee. The trading fee is held while the market is open; if the market becomes refundable because both sides do not meet the configured minimum conditions, or is cancelled while open, the stake and trading fee are refunded. See [Fees](fees.md) for other refund cases.

On the Enugu testnet (Market Manager V3), the trading fee goes to the treasury when you stake and is not refunded. See [Testnet market rules](testnet-setup.md#testnet-market-rules-market-manager-v3).

The minimum stake, minimum required on each side and other market settings may vary. Validator wallets cannot stake on any market. Contract versions and network rules may differ.

A transaction may require token approval before staking. Approval and staking are separate wallet transactions in many cases.

## Risks

Prediction markets involve risk. Outcomes depend on the market's resolution criteria and settlement rules. Only use assets you understand and never share wallet recovery phrases or private keys.
