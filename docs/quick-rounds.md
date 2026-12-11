# Quick Rounds

Quick Rounds are 5-minute "will it go up or down?" rounds on five assets: **Bitcoin (BTC), Ethereum (ETH), Gold,
Solana (SOL) and BNB**. They run alongside the YES/NO markets on the Enugu testnet and will run on mainnet too. Find them under
**Markets → Quick Rounds**, and pick the asset at the top (each one has its own colour).

Each asset has its own contract (the same contract, deployed once per asset), its own rounds, pools and history.

## How a round works

Every round is named by the time it locks, always on a 5-minute mark (10:00, 10:05, 10:10 …).

1. **Betting (5 minutes before the lock):** pick **UP** or **DOWN** and stake 1 to 100 USDC. You can add to your
   stake, but only on the side you picked first.
2. **Live (5 minutes):** betting is closed. The asset's USD price at the lock time is the **start price**.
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

The Asset Oracle bot reads the closing price of the asset's 1-minute candle on **Coinbase** at each 5-minute mark,
about 90 seconds after it, and records it on-chain. If Coinbase cannot be reached it uses **Binance** instead; a round
whose two prices come from different exchanges is refunded rather than compared.

| Asset | Coinbase | Binance (backup) |
| --- | --- | --- |
| Bitcoin | BTC-USD | BTCUSDT |
| Ethereum | ETH-USD | ETHUSDT |
| Gold | PAXG-USD | PAXGUSDT |
| Solana | SOL-USD | SOLUSDT |
| BNB | BNB-USD | BNBUSDT |

On mainnet the price is the middle of three exchanges' prices (**Coinbase, Binance and Kraken**), so no single exchange
decides a round.

Gold uses **PAX Gold (PAXG)**, a token backed by one troy ounce of gold each, so it trades around the clock like the
others.

Safety limits, enforced by the contract: a price more than **5%** away from the price 5 minutes earlier is refused
as a bad reading, and the wallet that records prices can only be changed **48 hours** after the change is announced.
The bot's wallet can never bet and can never move anyone's funds.

## Your rounds

The Quick Rounds card has three tabs (swipe sideways):

- **Live:** the round taking bets now, with the time left and both pools. Above it is the coin's own live price chart:
  the last hour of 1-minute candles, updated every second, with a dashed line at the live round's start price and faint
  bars on the minutes that set each round's price.
- **My stakes:** your rounds that are still running (for the asset you picked). Each card shows the start price, the
  price now and the move in dollars and percent.
- **Settled:** your finished rounds, with their start and end prices. **Collect all** claims every win and refund in one transaction.

Claims and refunds always work, even if new bets are paused.

## Contracts

| Network | Asset | Address |
| --- | --- | --- |
| Enugu testnet | Bitcoin | `0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2` ([explorer](https://scan-testnet.assetchain.org/address/0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2)) |
| Enugu testnet | Ethereum | `0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674` ([explorer](https://scan-testnet.assetchain.org/address/0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674)) |
| Enugu testnet | Gold | `0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0` ([explorer](https://scan-testnet.assetchain.org/address/0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0)) |
| Enugu testnet | Solana | `0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b` ([explorer](https://scan-testnet.assetchain.org/address/0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b)) |
| Mainnet | Bitcoin | `0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B` ([explorer](https://scan.assetchain.org/address/0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B)). Opens at launch. |

Ethereum, Gold, Solana and BNB on mainnet, and BNB on the Enugu testnet, use the same contract; their addresses are
listed here once deployed. Quick Rounds run on Asset Chain only: on BNB Smart Chain or Base the tab offers to switch
back to Asset Chain.

The Bitcoin contract is verified on the explorer; the Ethereum, Gold, Solana and BNB contracts use the same code. It has not been independently audited. See [Verified Contracts](verified-contracts.md).
