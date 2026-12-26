# Quick Rounds

Quick Rounds are 5-minute "will it go up or down?" rounds on **Bitcoin (BTC), Ethereum (ETH), Gold, Solana (SOL), BNB,
Zcash, Hyperliquid (HYPE), XRP and Pi Network**. RWA (Xend Finance) shows as **Soon** until it has a reliable price
source. Find them under **Markets → Quick Rounds**, and pick the asset at the top (each one has its own colour).

- **Testnet (Enugu):** open, in test USDC.
- **Mainnet (Asset Chain):** deployed on 26 December 2026, in USDT, and **paused for now**: no new bets until they
  open, which will be announced. Quick Rounds run on Asset Chain only.

Each asset has its own contract (the same contract, deployed once per asset), its own rounds, pools and history.

## How a round works

Every round is named by the time it locks, always on a 5-minute mark (10:00, 10:05, 10:10 …).

1. **Betting (5 minutes before the lock):** pick **UP** or **DOWN** and stake 1 to 100 (test USDC on testnet, USDT
   on mainnet). You can add to your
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

On testnet, the Asset Oracle bot reads the closing price of the asset's 1-minute candle on **Coinbase** at each
5-minute mark, about 90 seconds after it, and records it on-chain. If Coinbase cannot be reached it uses **Binance**
instead; a round whose two prices come from different exchanges is refunded rather than compared.

| Asset | Coinbase | Binance (backup) |
| --- | --- | --- |
| Bitcoin | BTC-USD | BTCUSDT |
| Ethereum | ETH-USD | ETHUSDT |
| Gold | PAXG-USD | PAXGUSDT |
| Solana | SOL-USD | SOLUSDT |
| BNB | BNB-USD | BNBUSDT |
| Zcash | ZEC-USD | ZECUSDT |
| Hyperliquid | HYPE-USD | HYPEUSDT |
| XRP | XRP-USD | XRPUSDT |

**Pi Network** isn't listed on Coinbase or Binance, so its price is always the middle of the closes on **Kraken**
(PI/USD), **OKX** and **Bitget** (PI/USDT), and at least two of them must agree within 0.5%.

On mainnet, Asset Oracle's bot records the middle of three exchanges' prices (**Coinbase, Binance and Kraken**), so
no single exchange decides a round. The contract accepts the price the bot records if it passes the limits below.

Gold uses **PAX Gold (PAXG)**, a token backed by one troy ounce of gold each, so it trades around the clock like the
others.

Safety limits, enforced by the contract: a price more than **5%** away from the price 5 minutes earlier is refused
as a bad reading, and the wallet that records prices can only be changed **48 hours** after the change is announced.
The bot's wallet can never bet and can never move anyone's funds, but the prices it records do decide each round.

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
| Enugu testnet | Bitcoin | `0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef` ([explorer](https://scan-testnet.assetchain.org/address/0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef)) |
| Enugu testnet | Ethereum | `0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c` ([explorer](https://scan-testnet.assetchain.org/address/0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c)) |
| Enugu testnet | Gold | `0x7d786a9E308012DfFA8500086f8F070170D18B2E` ([explorer](https://scan-testnet.assetchain.org/address/0x7d786a9E308012DfFA8500086f8F070170D18B2E)) |
| Enugu testnet | Solana | `0x3CdDDDeDddAEBd8099838D7335daE66005A7129A` ([explorer](https://scan-testnet.assetchain.org/address/0x3CdDDDeDddAEBd8099838D7335daE66005A7129A)) |
| Enugu testnet | BNB | `0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f` ([explorer](https://scan-testnet.assetchain.org/address/0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f)) |
| Mainnet (Asset Chain) | Bitcoin | `0x79CC9d072c33481A35E1cC2038eA1c2d5b2D473C` ([explorer](https://scan.assetchain.org/address/0x79CC9d072c33481A35E1cC2038eA1c2d5b2D473C)) |
| Mainnet (Asset Chain) | Ethereum | `0x309853c4F6C5aA700127550fBC446034b07c7757` ([explorer](https://scan.assetchain.org/address/0x309853c4F6C5aA700127550fBC446034b07c7757)) |
| Mainnet (Asset Chain) | Gold | `0x88c1101Eb9fB7441b9805A8d197E23c33635A7a3` ([explorer](https://scan.assetchain.org/address/0x88c1101Eb9fB7441b9805A8d197E23c33635A7a3)) |
| Mainnet (Asset Chain) | Solana | `0x737a52bD28332927eD2D5E1174DC635fBFdDF6e0` ([explorer](https://scan.assetchain.org/address/0x737a52bD28332927eD2D5E1174DC635fBFdDF6e0)) |
| Mainnet (Asset Chain) | BNB | `0xACd6e80087FE07da5ca867Db3d749cEf083E8092` ([explorer](https://scan.assetchain.org/address/0xACd6e80087FE07da5ca867Db3d749cEf083E8092)) |
| Mainnet (Asset Chain) | Zcash | `0x400979e4F27466E723a91649D943A283f00857e6` ([explorer](https://scan.assetchain.org/address/0x400979e4F27466E723a91649D943A283f00857e6)) |
| Mainnet (Asset Chain) | Hyperliquid (HYPE) | `0x694dEEE681f34Ad3d7562D2519c922B9e25506eC` ([explorer](https://scan.assetchain.org/address/0x694dEEE681f34Ad3d7562D2519c922B9e25506eC)) |
| Mainnet (Asset Chain) | XRP | `0xE9D9c4210B0b358Eee5eFb6F5B0416842Cadc8A9` ([explorer](https://scan.assetchain.org/address/0xE9D9c4210B0b358Eee5eFb6F5B0416842Cadc8A9)) |
| Mainnet (Asset Chain) | Pi Network | `0x447cC4554CD0E77D475817731a68a32570CC4337` ([explorer](https://scan.assetchain.org/address/0x447cC4554CD0E77D475817731a68a32570CC4337)) |
| Mainnet (Asset Chain) | RWA (Soon, stays paused) | `0x5a81a2cFD59Bd6322e0628cF4550bB208E0f3e34` ([explorer](https://scan.assetchain.org/address/0x5a81a2cFD59Bd6322e0628cF4550bB208E0f3e34)) |

Zcash, HYPE, XRP and Pi Network also run on the Enugu testnet; the app uses their testnet contracts.

Every asset uses the same contract code. Quick Rounds run on Asset Chain only. The first mainnet Quick Rounds
contracts (Bitcoin `0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B` and four others) are retired: see
[Verified Contracts](verified-contracts.md).

The mainnet contracts were checked by an independent security reviewer before they were deployed. See
[Verified Contracts](verified-contracts.md#verification-and-safety-notes).
