# Asset Chain Mainnet Setup

Asset Oracle's Mainnet market-manager contract has been deployed and source-verified on the Asset Chain explorer. Verification confirms the published source corresponds to the deployed contract; it is not an independent security audit or a statement that markets are currently open.

## Network details

- **Network:** Asset Chain Mainnet
- **Chain ID:** 42420
- **RPC:** https://mainnet-rpc.assetchain.org
- **Explorer:** https://scan.assetchain.org

## Add Mainnet to your wallet

Add the network using the details above or the official Asset Chain network instructions. Verify the chain ID and RPC carefully. Confirm the native gas token from official Asset Chain documentation before funding your wallet.

## Mainnet token configuration

The backend's mainnet profile is configured for USDT:

`0x26E490d30e73c36800788DC6d6315946C4BbEa24`

The application reads token decimals on-chain. Always verify the token contract on the explorer and check what the official application displays before approving or sending funds.

## Mainnet application

Website: https://assetoracleapp.xyz

## Verified contract

- **Contract:** AssetOracleMarketManagerV4
- **Address:** `0xA7a1d6fd9a3A18Dae2bB88A5f5e6fb4Ff55e74e6`
- **Verification:** Verified source code
- **Compiler:** Solidity 0.8.28
- **Optimizer:** Enabled (1 run); viaIR enabled
- **Explorer contract page:** https://scan.assetchain.org/address/0xA7a1d6fd9a3A18Dae2bB88A5f5e6fb4Ff55e74e6

## Safety checks

- Confirm the URL and network before every transaction.
- Never use testnet tokens or addresses for mainnet transactions, or vice versa.
- Verify protocol contracts on the explorer and against official project documentation.
- Contract verification is not equivalent to an independent audit.
- Never share a seed phrase, private key or wallet recovery information.
- Read the market question, resolution conditions and applicable fees before staking.
