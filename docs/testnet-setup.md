# Asset Chain Enugu Testnet Setup

Asset Oracle's Testnet market-manager contract is deployed and source-verified on the Enugu Testnet explorer. Test assets have no real-world value.

## Network details

- **Network:** Asset Chain Enugu Testnet
- **Chain ID:** 42421
- **RPC:** https://enugu-rpc.assetchain.org
- **Explorer:** https://scan-testnet.assetchain.org
- **Native gas token:** RWA

## Verified contract

- **Contract:** AssetOracleMarketManager (V3)
- **Address:** `0x1Cdc838bfF36b3AF7b4AF0243bc01F3c3aE319D3`
- **Verification:** Verified source code
- **Compiler:** Solidity 0.8.28
- **Optimizer:** Enabled (200 runs); viaIR enabled
- **Explorer contract page:** https://scan-testnet.assetchain.org/address/0x1Cdc838bfF36b3AF7b4AF0243bc01F3c3aE319D3

## Add the network

Use the network details above to add Enugu testnet to an EVM-compatible wallet. Refer to the [Asset Chain documentation](https://docs.assetchain.org/general-info/add-asset-chain) for network setup instructions.

## Get test tokens

1. Claim test RWA (for gas) and test USDC at [assetclaw.xyz/testnet](https://assetclaw.xyz/testnet). The Portfolio page's **Claim test gas and USDC here** button opens it.
2. Visit [Asset Oracle Testnet](https://testnet.assetoracleapp.xyz) and connect your wallet.
3. If the faucet is unavailable, contact the testnet administrator.

Use only the approved test token for the current testnet deployment. Never send mainnet funds to testnet contracts.

## Testnet market rules (Market Manager V3)

The testnet runs Market Manager **V3**. Several rules differ from the Mainnet V4 contract described in [Fees](fees.md), [Resolution and Evidence](resolution.md) and [Disputes](disputes.md):

- **Trading fee:** 1% of the stake, charged in addition to the stake and rounded up. On V3 it is credited to the treasury when you stake and is **not refunded**, including when a market is cancelled or becomes refundable.
- **No both-sides requirement:** a V3 market can be resolved even if one side has no stakes.
- **No winning-side stakes:** if the final outcome is a side nobody staked on, each participant receives **75%** of their stake back and the remaining 25% goes to the treasury.
- **Settlement fee:** the snapshotted settlement fee (default 10%) is taken from the market pool. On V3 it is not capped by the losing-side pool.
- **Validator votes:** automated markets resolve on **one** validator vote; manual markets need two matching votes out of three. Disputes always need two matching votes.
- **Refunds:** cancelled or refundable markets return your stake only (not the trading fee).

Dispute bonds, the seven-day dispute timeout, and the 15% / 85% validator / treasury split of the settlement fee work the same way as on V4.
