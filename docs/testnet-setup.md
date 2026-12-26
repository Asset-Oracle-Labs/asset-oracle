# Asset Chain Enugu Testnet Setup

Asset Oracle's testnet contracts run on the Enugu Testnet. Test assets have no real-world value.

## Network details

- **Network:** Asset Chain Enugu Testnet
- **Chain ID:** 42421
- **RPC:** https://enugu-rpc.assetchain.org
- **Explorer:** https://scan-testnet.assetchain.org
- **Native gas token:** RWA

## Contracts

- **Asset Oracle Markets V5:** `0x6647685320a72415a0dd101c6e80B28854c445f9` (YES/NO markets)
- **Asset Oracle Verify:** `0xF5a8498Ff636b01AFff8285777BfFE400fFa3321`
- **Quick Rounds:** Bitcoin `0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef`, Ethereum `0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c`,
  Gold `0x7d786a9E308012DfFA8500086f8F070170D18B2E`, Solana `0x3CdDDDeDddAEBd8099838D7335daE66005A7129A`,
  BNB `0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f`, plus Zcash, HYPE, XRP and Pi Network (see [Quick Rounds](quick-rounds.md))
- **Asset Oracle Test USDC (tUSDC):** `0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF` (6 decimals)

Full list: [Verified Contracts](verified-contracts.md).

## Add the network

Use the network details above to add Enugu testnet to an EVM-compatible wallet. Refer to the [Asset Chain documentation](https://docs.assetchain.org/general-info/add-asset-chain) for network setup instructions.

## Get test tokens

1. Claim test RWA for gas at [faucet.assetchain.org](https://faucet.assetchain.org) (tap **Start Mining RWA**, then **Claim**) or at [assetclaw.xyz/testnet](https://assetclaw.xyz/testnet).
2. Visit [Asset Oracle Testnet](https://testnet.assetoracleapp.xyz) and connect your wallet.
3. On the Portfolio page, tap **Get 100 test USDC** to claim Asset Oracle Test USDC (once every 24 hours).
4. If either is unavailable, contact the testnet administrator.

Use only the approved test token for the current testnet deployment. Never send mainnet funds to testnet contracts.

## Testnet market rules

Testnet runs Markets V5 with Asset Oracle Verify, and Quick Rounds. The rules in
[Fees](fees.md), [Resolution and Evidence](resolution.md) and [Disputes](disputes.md) apply on testnet as written,
with test USDC instead of USDT. The testnet minimums are a 2 USDC stake, 5 USDC on each side by close, and a 5 USDC
dispute deposit.
