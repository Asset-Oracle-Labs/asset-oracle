# Asset Chain Mainnet Setup

Mainnet runs Asset Oracle Verify, Markets V6, Position Exchange, Parlay and Results on Asset Chain, BNB Smart Chain and
Base, plus Quick Rounds on Asset Chain, all with USDT. Their addresses are in [Verified Contracts](verified-contracts.md).

## Network details

- **Network:** Asset Chain Mainnet
- **Chain ID:** 42420
- **RPC:** https://mainnet-rpc.assetchain.org
- **Explorer:** https://scan.assetchain.org

## Supported networks on mainnet

The site runs on **Asset Chain (42420)**, **BNB Smart Chain (56)** and **Base (8453)**. Switch with the network button
beside the wallet; the line under the header shows the chain the wallet is on. Whichever you pick, the whole site
follows it: sign-in names that chain, Portfolio shows that chain's USDT and gas token (RWA, BNB or ETH), positions and
pool totals come from that chain, and explorer links open the Asset Chain Explorer, BscScan or BaseScan. Every approved
market is published on all three chains, each with its own pool, and points from all three count on one leaderboard.
Quick Rounds stay on Asset Chain.

| Network | Chain ID | Explorer | Gas token |
| --- | --- | --- | --- |
| Asset Chain | 42420 | https://scan.assetchain.org | RWA |
| BNB Smart Chain | 56 | https://bscscan.com | BNB |
| Base | 8453 | https://basescan.org | ETH |

USDT uses 6 decimals on Base and 18 on Asset Chain and BNB Smart Chain; the site reads this on-chain. Only use the
contract addresses listed in [Verified Contracts](verified-contracts.md) for each chain.

## Add Mainnet to your wallet

Add the network using the details above or the official Asset Chain network instructions. Verify the chain ID and RPC carefully. Confirm the native gas token from official Asset Chain documentation before funding your wallet.

## Mainnet token configuration

USDT on each chain:

- Asset Chain: `0x26E490d30e73c36800788DC6d6315946C4BbEa24`
- BNB Smart Chain: `0x55d398326f99059fF775485246999027B3197955`
- Base: `0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2`

The application reads token decimals on-chain. Always verify the token contract on the explorer and check what the official application displays before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Contracts

All mainnet contract addresses, for each chain, are listed in [Verified Contracts](verified-contracts.md). Only use
those addresses.

## Mainnet market rules

Mainnet runs Markets V6 with Asset Oracle Verify (five validators, 3 of 5 decide). The rules in [Fees](fees.md),
[Resolution and Evidence](resolution.md) and [Disputes](disputes.md) apply, with USDT:

- **Minimums:** a 2 USDT stake, 5 USDT on each side by close (otherwise everyone is refunded in full), and a 5 USDT
  dispute deposit.
- **Dispute window:** 1 hour after the validators' result for markets published since December 13, 2026.
- **Fees:** 1% trading fee on top of the stake (20% of it to the market's fee creator once released), 10% of the
  winners' profit at settlement, and 1% paid by the seller when a position is sold early.
- **Stake caps:** on Base, 50 USDT a wallet and 500 USDT a market; on "Can be influenced" markets, usually 25 a wallet
  and 250 a market. These are applied by the site and the AI connector, not by the contract.
- **Mainnet only:** cash out early, trading at your own price, rolling parlays and Telegram alerts. See
  [Participating in a Market](participating.md#mainnet-cash-out-trading-and-parlays).

## Feature switches

Onboarding features (`settings`, `walkthrough`) are on for testnet and mainnet. To turn one off, list it in the
site's `VITE_FEATURES_OFF` build variable (for example `walkthrough`).

## Safety checks

- Confirm the URL and network before every transaction.
- Never use testnet tokens or addresses for mainnet transactions, or vice versa.
- Verify protocol contracts on the explorer and against official project documentation.
- Contract verification is not equivalent to an independent audit.
- Never share a seed phrase, private key or wallet recovery information.
- Read the market question, resolution conditions and applicable fees before staking.
