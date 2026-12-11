# Asset Chain Enugu Testnet Setup

Asset Oracle's testnet contracts are deployed and source-verified on the Enugu Testnet explorer. Test assets have no real-world value.

## Network details

- **Network:** Asset Chain Enugu Testnet
- **Chain ID:** 42421
- **RPC:** https://enugu-rpc.assetchain.org
- **Explorer:** https://scan-testnet.assetchain.org
- **Native gas token:** RWA

## Contracts

- **Quick Rounds:** Bitcoin `0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2`, Ethereum `0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674`,
  Gold `0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0`, Solana `0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b` (see [Quick Rounds](quick-rounds.md))
- **Asset Oracle Markets V5:** `0x3636eb0cFB9C5D335A8907F31a7b98E78e25e08d` (YES/NO markets)
- **Asset Oracle Verify:** `0x0AA49939B48639A34b78514f330B1CCFb2510290`

All are source-verified (Solidity 0.8.28). Full list: [Verified Contracts](verified-contracts.md).

## Add the network

Use the network details above to add Enugu testnet to an EVM-compatible wallet. Refer to the [Asset Chain documentation](https://docs.assetchain.org/general-info/add-asset-chain) for network setup instructions.

## Get test tokens

1. Claim test RWA (for gas) and test USDC at [assetclaw.xyz/testnet](https://assetclaw.xyz/testnet). The Portfolio page's **Claim test gas and USDC here** button opens it.
2. Visit [Asset Oracle Testnet](https://testnet.assetoracleapp.xyz) and connect your wallet.
3. If the faucet is unavailable, contact the testnet administrator.

Use only the approved test token for the current testnet deployment. Never send mainnet funds to testnet contracts.

## Testnet market rules

Testnet runs the same contracts mainnet will use: Markets V5 with Asset Oracle Verify, and Quick Rounds. The rules in
[Fees](fees.md), [Resolution and Evidence](resolution.md) and [Disputes](disputes.md) apply on testnet as written,
with test USDC instead of USDT. The testnet minimums are a 2 USDC stake, 5 USDC on each side by close, and a 5 USDC
dispute deposit.
