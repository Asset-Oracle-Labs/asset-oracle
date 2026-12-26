# Verified Contracts

This page lists Asset Oracle's current contract deployments. Only these addresses are in use. Always check an
address on the explorer before you interact with it.

## Asset Chain Enugu Testnet (chain ID 42421)

| Contract | Address | Status |
| --- | --- | --- |
| Asset Oracle Verify | [`0xF5a8498Ff636b01AFff8285777BfFE400fFa3321`](https://scan-testnet.assetchain.org/address/0xF5a8498Ff636b01AFff8285777BfFE400fFa3321) | Live. Five validators, 3 of 5 decide. |
| Asset Oracle Markets V5 | [`0x6647685320a72415a0dd101c6e80B28854c445f9`](https://scan-testnet.assetchain.org/address/0x6647685320a72415a0dd101c6e80B28854c445f9) | Live. YES/NO markets. |
| Quick Rounds (Bitcoin) | [`0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef`](https://scan-testnet.assetchain.org/address/0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef) | Live. See [Quick Rounds](quick-rounds.md). |
| Quick Rounds (Ethereum) | [`0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c`](https://scan-testnet.assetchain.org/address/0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c) | Live. Same code as Bitcoin. |
| Quick Rounds (Gold) | [`0x7d786a9E308012DfFA8500086f8F070170D18B2E`](https://scan-testnet.assetchain.org/address/0x7d786a9E308012DfFA8500086f8F070170D18B2E) | Live. Same code as Bitcoin. |
| Quick Rounds (Solana) | [`0x3CdDDDeDddAEBd8099838D7335daE66005A7129A`](https://scan-testnet.assetchain.org/address/0x3CdDDDeDddAEBd8099838D7335daE66005A7129A) | Live. Same code as Bitcoin. |
| Quick Rounds (BNB) | [`0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f`](https://scan-testnet.assetchain.org/address/0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f) | Live. Same code as Bitcoin. |
| Asset Oracle Test USDC (tUSDC) | [`0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF`](https://scan-testnet.assetchain.org/address/0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF) | 6 decimals. The only token accepted on testnet. Claim it free on the Portfolio page. |

Compiler: Solidity 0.8.28, optimizer enabled (200 runs), viaIR enabled.

## Mainnet

Mainnet is open on **Asset Chain (42420)**, with USDT. BNB Smart Chain (56) and Base (8453) have contracts deployed but
are not open yet: a wallet on either sees a "coming soon" screen until each one opens.

### Asset Chain (42420)

These contracts were deployed on 26 December 2026 and are owned by the owner timelock below, so every owner change
waits 48 hours (see [Verification and safety notes](#verification-and-safety-notes)).

| Contract | Address |
| --- | --- |
| Asset Oracle Verify V2 | [`0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8`](https://scan.assetchain.org/address/0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8) |
| Asset Oracle Markets V7 | [`0x2a6f4131c498A9ab0d87f282cAD0d09Ac155D8Be`](https://scan.assetchain.org/address/0x2a6f4131c498A9ab0d87f282cAD0d09Ac155D8Be) |
| Position Exchange V2 | [`0xd12D6D523a17CD4DFE6B3f19a22Bc0c8D92A5B5B`](https://scan.assetchain.org/address/0xd12D6D523a17CD4DFE6B3f19a22Bc0c8D92A5B5B) |
| Parlay V2 | [`0xa95fDd36a5eE22F95c73015E367382aa988fc1eC`](https://scan.assetchain.org/address/0xa95fDd36a5eE22F95c73015E367382aa988fc1eC) |
| Results | [`0x7c7f382843C37978065c97a0822b40144014d560`](https://scan.assetchain.org/address/0x7c7f382843C37978065c97a0822b40144014d560) |
| Proposal fee escrow V2 | [`0x1193166D40300eFBf8dE1492Bbf366CC351EDF56`](https://scan.assetchain.org/address/0x1193166D40300eFBf8dE1492Bbf366CC351EDF56) |
| Rewards pot | [`0xAE0242134B1B9cCc58639af0B6D31a74750Fb001`](https://scan.assetchain.org/address/0xAE0242134B1B9cCc58639af0B6D31a74750Fb001) |
| Agent Allowance | [`0x7b9e7089110204F74Fe97e9202CDE12Aa0334b3B`](https://scan.assetchain.org/address/0x7b9e7089110204F74Fe97e9202CDE12Aa0334b3B) |
| Owner timelock (48 hours) | [`0xB49a0805c190D8d10837db9935815fCf7Be054b5`](https://scan.assetchain.org/address/0xB49a0805c190D8d10837db9935815fCf7Be054b5) |
| USDT (18 decimals) | [`0x26E490d30e73c36800788DC6d6315946C4BbEa24`](https://scan.assetchain.org/address/0x26E490d30e73c36800788DC6d6315946C4BbEa24) |

Quick Rounds V2, one contract per asset. They are paused for now: no new bets until they open. See [Quick Rounds](quick-rounds.md).

| Asset | Address |
| --- | --- |
| Bitcoin | [`0x79CC9d072c33481A35E1cC2038eA1c2d5b2D473C`](https://scan.assetchain.org/address/0x79CC9d072c33481A35E1cC2038eA1c2d5b2D473C) |
| Ethereum | [`0x309853c4F6C5aA700127550fBC446034b07c7757`](https://scan.assetchain.org/address/0x309853c4F6C5aA700127550fBC446034b07c7757) |
| Gold (PAXG) | [`0x88c1101Eb9fB7441b9805A8d197E23c33635A7a3`](https://scan.assetchain.org/address/0x88c1101Eb9fB7441b9805A8d197E23c33635A7a3) |
| Solana | [`0x737a52bD28332927eD2D5E1174DC635fBFdDF6e0`](https://scan.assetchain.org/address/0x737a52bD28332927eD2D5E1174DC635fBFdDF6e0) |
| BNB | [`0xACd6e80087FE07da5ca867Db3d749cEf083E8092`](https://scan.assetchain.org/address/0xACd6e80087FE07da5ca867Db3d749cEf083E8092) |
| Zcash | [`0x400979e4F27466E723a91649D943A283f00857e6`](https://scan.assetchain.org/address/0x400979e4F27466E723a91649D943A283f00857e6) |
| Hyperliquid (HYPE) | [`0x694dEEE681f34Ad3d7562D2519c922B9e25506eC`](https://scan.assetchain.org/address/0x694dEEE681f34Ad3d7562D2519c922B9e25506eC) |
| XRP | [`0xE9D9c4210B0b358Eee5eFb6F5B0416842Cadc8A9`](https://scan.assetchain.org/address/0xE9D9c4210B0b358Eee5eFb6F5B0416842Cadc8A9) |
| Pi Network | [`0x447cC4554CD0E77D475817731a68a32570CC4337`](https://scan.assetchain.org/address/0x447cC4554CD0E77D475817731a68a32570CC4337) |
| RWA (Xend Finance) (stays paused: shown as Soon until it has an agreed price source) | [`0x5a81a2cFD59Bd6322e0628cF4550bB208E0f3e34`](https://scan.assetchain.org/address/0x5a81a2cFD59Bd6322e0628cF4550bB208E0f3e34) |

**Retired on Asset Chain:** the first mainnet set (Markets V6 `0xeEAdC533d97cC4A04c94863cad52b2b098D74c37`, Verify
`0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D`, Position Exchange `0xC02A2621Dae6E6599d69b0773f21890c828f8F37`, Parlay
`0x0286192214244B667Fcd20D98766F9df16e2110b`, Results `0xA356e98F1fbCad37Cd02889a4107cD8657036D0F`, proposal fee escrow
`0x2bbccEF5F5Ef886bD7b8024381dd3030933AA111`) and the first Quick Rounds contracts (Bitcoin
`0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B`, Ethereum `0x24cad11c309Cf816981bc67ea5eb492f85291627`, Gold
`0xf0cbE200De65e698B9A387cdF381faBB8a90E025`, Solana `0x834CE3abbe3904B4364B21Af6831198B00DA085e`, BNB
`0x981083bB808eb2e777aB3F38887279B02604d94a`). The site no longer uses them. Don't send new stakes or bets to them.

### BNB Smart Chain (56), not open yet

The first mainnet set (Markets V6), deployed but closed until BNB Smart Chain opens.

| Contract | Address |
| --- | --- |
| Asset Oracle Verify | [`0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D`](https://bscscan.com/address/0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D) |
| Asset Oracle Markets V6 | [`0xeEAdC533d97cC4A04c94863cad52b2b098D74c37`](https://bscscan.com/address/0xeEAdC533d97cC4A04c94863cad52b2b098D74c37) |
| Position Exchange | [`0xC02A2621Dae6E6599d69b0773f21890c828f8F37`](https://bscscan.com/address/0xC02A2621Dae6E6599d69b0773f21890c828f8F37) |
| Parlay | [`0x0286192214244B667Fcd20D98766F9df16e2110b`](https://bscscan.com/address/0x0286192214244B667Fcd20D98766F9df16e2110b) |
| Results | [`0xA356e98F1fbCad37Cd02889a4107cD8657036D0F`](https://bscscan.com/address/0xA356e98F1fbCad37Cd02889a4107cD8657036D0F) |
| USDT (18 decimals) | [`0x55d398326f99059fF775485246999027B3197955`](https://bscscan.com/address/0x55d398326f99059fF775485246999027B3197955) |

### Base (8453), not open yet

The first mainnet set (Markets V6), deployed but closed until Base opens.

| Contract | Address |
| --- | --- |
| Asset Oracle Verify | [`0xeEAdC533d97cC4A04c94863cad52b2b098D74c37`](https://basescan.org/address/0xeEAdC533d97cC4A04c94863cad52b2b098D74c37) |
| Asset Oracle Markets V6 | [`0xA356e98F1fbCad37Cd02889a4107cD8657036D0F`](https://basescan.org/address/0xA356e98F1fbCad37Cd02889a4107cD8657036D0F) |
| Position Exchange | [`0xdae4D9634cC8Aad285d7E10b896e8fAB2bF9458A`](https://basescan.org/address/0xdae4D9634cC8Aad285d7E10b896e8fAB2bF9458A) |
| Parlay | [`0x54B6e3BA9FF273B03F5d7DbEEC97c28BE445a4a1`](https://basescan.org/address/0x54B6e3BA9FF273B03F5d7DbEEC97c28BE445a4a1) |
| Results | [`0x24cad11c309Cf816981bc67ea5eb492f85291627`](https://basescan.org/address/0x24cad11c309Cf816981bc67ea5eb492f85291627) |
| USDT (6 decimals) | [`0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2`](https://basescan.org/address/0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2) |

Compiler: Solidity 0.8.28, optimizer enabled (200 runs), viaIR enabled.

## Verification and safety notes

Explorer source verification makes the contract source and compiler settings publicly inspectable. It does **not**
by itself make a contract risk-free.

- **Asset Chain:** an independent security reviewer checked the contracts now live on Asset Chain before they were
  deployed on 26 December 2026, and its fixes are in them.
- **BNB Smart Chain and Base:** they still hold the first mainnet set (Markets V6). The reviewer's fixes are not in
  it, and neither chain is open yet.

**Who owns the Asset Chain contracts:** the owner timelock (`0xB49a0805c190D8d10837db9935815fCf7Be054b5`). The owner's
wallet can only schedule a change there, and the change can be carried out only 48 hours later, so anyone can see it
coming. A second wallet can cancel a scheduled change. Pausing, cancelling a market before it closes and a few other
safety actions stay instant.

What the owner can and can't do: pause new stakes and bets (claims and refunds keep working), cancel a market while
it is still open (everyone is refunded), change fees for future markets within caps the contracts set, choose the
five Verify validators and replace one 48 hours after announcing it, and grant market-creator roles. It cannot
withdraw anyone's stakes or winnings, change a final result, or upgrade the contracts.

Always confirm the network and address before interacting with a contract. Never use a mainnet address on testnet or
a testnet address on mainnet.

See [Mainnet Setup](mainnet-setup.md) and [Testnet Setup](testnet-setup.md) for network instructions.
