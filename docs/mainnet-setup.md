# Asset Chain Mainnet Setup

This guide explains the configured Asset Chain Mainnet network profile. **It is not confirmation that Asset Oracle markets or the market-manager contract are live on mainnet.** Confirm availability in the official application and the published deployment directory before transacting.

## Network details

- Network: Asset Chain Mainnet
- Chain ID: 42420
- RPC: https://mainnet-rpc.assetchain.org
- Explorer: https://scan.assetchain.org

## Add Mainnet to your wallet

Add the network using the details above or the official Asset Chain network instructions. Verify the chain ID and RPC carefully. Confirm the network's native gas token from official Asset Chain documentation before funding your wallet.

## Mainnet token configuration

The backend's mainnet profile is configured for USDT:

`0x26E490d30e73c36800788DC6d6315946C4BbEa24`

The application reads token decimals on-chain. Always verify the token contract on the explorer and check what the official application displays before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Contract deployment status

Mainnet deployment and readiness are separate from the network configuration. The backend and contract repository contain deployment preparation and readiness gates, but this documentation does not establish that the market manager, proposal escrow or other protocol contracts have been deployed, audited or verified on mainnet.

The official contract directory should be populated only after deployment addresses and transactions are independently verified. Do not rely on an unconfirmed manager address or interact with a contract address copied from unofficial sources.

## Safety checks

- Confirm the URL and network before every transaction.
- Never use testnet tokens or addresses for mainnet transactions, or vice versa.
- Verify each protocol contract against the official deployment directory and explorer.
- Never share a seed phrase, private key or wallet recovery information.
- Read the market question, resolution conditions and applicable fees before staking.
