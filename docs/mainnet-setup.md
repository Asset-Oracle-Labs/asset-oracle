# Asset Chain Mainnet Setup

Asset Oracle is preparing for Asset Chain mainnet. Markets are **not open on mainnet yet**. Mainnet will run Asset Oracle Verify, Markets V5 and Quick Rounds, with USDT; their addresses will be listed in [Verified Contracts](verified-contracts.md) once deployed.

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

The backend's mainnet profile is configured for USDT:

`0x26E490d30e73c36800788DC6d6315946C4BbEa24`

The application reads token decimals on-chain. Always verify the token contract on the explorer and check what the official application displays before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Contracts

- **Asset Oracle Markets V5:** `0x334c3c70d2890b3A04e2841018697BA68177185b` (YES/NO markets)
- **Asset Oracle Verify:** `0x825Ee6844C4Ee1180f184a706cBE6fdfd950B75E`
- **Quick Rounds:** `0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B`
- **Proposal fee escrow:** `0x2bbccEF5F5Ef886bD7b8024381dd3030933AA111`

Markets open to the public at launch. An earlier Market Manager V4 contract (`0xA7a1d6fd9a3A18Dae2bB88A5f5e6fb4Ff55e74e6`)
was deployed but never opened and will not be used. Only use the addresses listed in
[Verified Contracts](verified-contracts.md).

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
