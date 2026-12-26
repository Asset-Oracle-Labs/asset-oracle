# Asset Chain Mainnet Setup

Mainnet is open on **Asset Chain**, with USDT. It runs Asset Oracle Verify V2, Markets V7, Position Exchange V2,
Parlay V2, Results, the rewards pot, the Agent Allowance and Quick Rounds, all owned by a 48-hour owner timelock. Their
addresses are in [Verified Contracts](verified-contracts.md).

## Network details

- **Network:** Asset Chain Mainnet
- **Chain ID:** 42420
- **RPC:** https://mainnet-rpc.assetchain.org
- **Explorer:** https://scan.assetchain.org
- **Gas token:** RWA

## Supported networks on mainnet

The site runs on **Asset Chain (42420)**. **BNB Smart Chain (56)** and **Base (8453)** are coming soon: their
contracts are deployed, but a wallet on either chain sees a "coming soon" screen, on every page, until each one opens.
The line under the header shows the chain the wallet is on, and the site asks you to switch to Asset Chain.

| Network | Chain ID | Explorer | Gas token | Status |
| --- | --- | --- | --- | --- |
| Asset Chain | 42420 | https://scan.assetchain.org | RWA | Open |
| BNB Smart Chain | 56 | https://bscscan.com | BNB | Coming soon |
| Base | 8453 | https://basescan.org | ETH | Coming soon |

USDT uses 18 decimals on Asset Chain and BNB Smart Chain and 6 on Base; the site reads this on-chain. Only use the
contract addresses listed in [Verified Contracts](verified-contracts.md) for each chain.

## Add Mainnet to your wallet

Add the network using the details above or the official Asset Chain network instructions. Verify the chain ID and RPC
carefully. Confirm the native gas token from official Asset Chain documentation before funding your wallet.

## Mainnet token configuration

USDT on each chain:

- Asset Chain: `0x26E490d30e73c36800788DC6d6315946C4BbEa24`
- BNB Smart Chain (coming soon): `0x55d398326f99059fF775485246999027B3197955`
- Base (coming soon): `0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2`

The application reads token decimals on-chain. Always verify the token contract on the explorer and check what the
official application displays before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Contracts

All mainnet contract addresses, for each chain, are listed in [Verified Contracts](verified-contracts.md). Only use
those addresses. The first Asset Chain set (Markets V6 and the first Quick Rounds contracts) is retired.

## Mainnet market rules

Asset Chain runs Markets V7 with Asset Oracle Verify V2 (five validators, 3 of 5 decide). The rules in
[Fees](fees.md), [Resolution and Evidence](resolution.md) and [Disputes](disputes.md) apply, with USDT:

- **Minimums:** a 2 USDT stake and 5 USDT on each side by close (otherwise everyone is refunded in full).
- **Dispute deposit:** 5 USDT, or 1% of the market's pool if that is more (at most 10,000 USDT). Only someone who
  staked at least the minimum in the market themselves can dispute.
- **Dispute window:** 1 hour after the validators' result.
- **Fees:** a 2% trading fee on top of the stake (once released, 20% of it to the market's fee creator and 40% to the
  rewards pot for ambassadors and affiliates), 5% of the winners' profit at settlement, and 1% paid by the seller when
  a position is sold early.
- **Stake caps:** on "Can be influenced" markets, usually 25 USDT a wallet and 250 a market. These are applied by the
  site and the AI connector, not by the contract.
- **Mainnet only:** cash out early, trading at your own price, rolling parlays, AI allowances and Telegram alerts. See
  [Participating in a Market](participating.md#mainnet-cash-out-trading-and-parlays).
- **Quick Rounds:** deployed for nine assets plus RWA, and paused for now. See [Quick Rounds](quick-rounds.md).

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
