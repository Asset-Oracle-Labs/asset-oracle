# Asset Chain Mainnet Setup

This guide is for using Asset Oracle on Asset Chain Mainnet. Confirm that the application is explicitly displaying Mainnet before signing or sending any transaction.

## Network details

- Network: Asset Chain Mainnet
- Chain ID: 42420
- RPC: https://mainnet-rpc.assetchain.org
- Explorer: https://scan.assetchain.org
- Native gas asset: RWA

## Add Mainnet to your wallet

Add the network using the settings above or use the official Asset Chain network setup documentation. Verify the chain ID and RPC carefully.

## Mainnet token

The current mainnet configuration uses USDT as the fee/staking token. The token address configured in the application source is:

`0x26E490d30e73c36800788DC6d6315946C4BbEa24`

Token decimals are read on-chain by the application. Always confirm the token displayed by the application and on the explorer before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Safety checks

- Confirm the URL and network before every transaction.
- Never use testnet tokens or addresses for mainnet transactions, or vice versa.
- Verify the market manager contract address against the official deployment information before interacting.
- Never share a seed phrase, private key or wallet recovery information.
- Read the market rules and resolution conditions before staking.

> Mainnet contract deployment details and contract verification links should only be published here after the deployment is confirmed and independently verified.
