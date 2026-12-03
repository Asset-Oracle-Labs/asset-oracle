# Quick Rounds

Quick Rounds are 5-minute "will Bitcoin go up or down?" rounds. They run alongside the YES/NO markets on the Enugu
testnet and will run on mainnet too. Find them under **Markets → Quick Rounds**.

## How a round works

Every round is named by the time it locks, always on a 5-minute mark (10:00, 10:05, 10:10 …).

1. **Betting (5 minutes before the lock):** pick **UP** or **DOWN** and stake 1 to 100 USDC. You can add to your
   stake, but only on the side you picked first.
2. **Live (5 minutes):** betting is closed. The BTC/USD price at the lock time is the **start price**.
3. **Result:** the price 5 minutes later is the **end price**. Higher than the start: **UP** wins. Lower: **DOWN** wins.

A new round opens for betting every 5 minutes, so there is always one taking bets.

## Payouts

Winners get their stake back plus their share of the losing side's pool, less a fee of **10% of the profit** (never
of the stake). The fee is fixed for a round when its first bet arrives.

Example: UP has 30 USDC and DOWN has 20 USDC. UP wins and you staked 10 of the UP side's 30. Your share of the losing
pool is 10 / 30 × 20 = 6.67 USDC, so you receive 10 + 6.67 − 0.67 = 16 USDC.

## Full refunds, no fee

A round is refunded in full when:

- only one side was staked (nobody to win from);
- the end price equals the start price;
- the two prices came from different sources (see below);
- a price was not recorded within 30 minutes of its time.

## Where the price comes from

The Asset Oracle bot reads the closing price of the 1-minute BTC-USD candle on **Coinbase** at each 5-minute mark,
about 90 seconds after it, and records it on-chain. If Coinbase cannot be reached it uses **Binance** (BTC/USDT)
instead; a round whose two prices come from different exchanges is refunded rather than compared.

Safety limits, enforced by the contract: a price more than **5%** away from the price 5 minutes earlier is refused
as a bad reading, and the wallet that records prices can only be changed **48 hours** after the change is announced.
The bot's wallet can never bet and can never move anyone's funds.

## Your rounds

The Quick Rounds card has three tabs (swipe sideways):

- **Live:** the round taking bets now, with the time left and both pools.
- **My stakes:** your rounds that are still running.
- **Settled:** your finished rounds. **Collect all** claims every win and refund in one transaction.

Claims and refunds always work, even if new bets are paused.

## Contract

| Network | Address |
| --- | --- |
| Enugu testnet | `0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2` ([explorer](https://scan-testnet.assetchain.org/address/0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2)) |
| Mainnet | `0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B` ([explorer](https://scan.assetchain.org/address/0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B)). Opens at launch. |

The contract is verified on the explorer. It has not been independently audited. See [Verified Contracts](verified-contracts.md).
