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

On Markets V5 (testnet) and V6 (mainnet), the 1% trading fee is charged **in addition to** the stake and rounded up, so the approval and stake
transaction must cover the stake plus fee. The fee is held while the market is open; if the market closes without
enough stakes on both sides, or is cancelled while open, the stake and the trading fee are refunded. See
[Fees](fees.md) for other cases.

For 5-minute rounds on Bitcoin, Ethereum, Gold, Solana and BNB, see [Quick Rounds](quick-rounds.md).

The minimum stake (testnet: 2 USDC), the minimum on each side (testnet: 5 USDC) and other settings are fixed per market. Validator wallets cannot stake on any market.

Some markets carry stake caps: markets labelled **Can be influenced** (usually 25 a wallet and 250 for the whole
market) and, on mainnet, every market on Base (50 USDT a wallet, 500 USDT a market). The market page shows the limit.

## Play limits

In Portfolio, under Responsible play, you can set a daily stake limit, take a break or exclude yourself. These limits
are applied by the Asset Oracle website, including to actions an AI assistant prepares for you there. The contracts do
not know about them, so a transaction sent to a contract directly or through another app is not stopped.

A transaction may require token approval before staking. Approval and staking are separate wallet transactions in many cases.

## Risks

Prediction markets involve risk. Outcomes depend on the market's resolution criteria and settlement rules. Only use assets you understand and never share wallet recovery phrases or private keys.
