# Verified Contracts

This page lists Asset Oracle's official contract deployments. The source code of each has been verified on the Asset
Chain explorer for its network.

## Asset Chain Enugu Testnet (chain ID 42421)

| Contract | Address | Status |
| --- | --- | --- |
| Asset Oracle Verify | [`0x0AA49939B48639A34b78514f330B1CCFb2510290`](https://scan-testnet.assetchain.org/address/0x0AA49939B48639A34b78514f330B1CCFb2510290) | Live. Five validators, 3 of 5 decide. |
| Asset Oracle Markets V5 | [`0x3636eb0cFB9C5D335A8907F31a7b98E78e25e08d`](https://scan-testnet.assetchain.org/address/0x3636eb0cFB9C5D335A8907F31a7b98E78e25e08d) | Live. About 40 new markets a day on testnet. |
| Quick Rounds (Bitcoin) | [`0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2`](https://scan-testnet.assetchain.org/address/0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2) | Live. See [Quick Rounds](quick-rounds.md). |
| Quick Rounds (Ethereum) | [`0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674`](https://scan-testnet.assetchain.org/address/0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674) | Live. Same code as Bitcoin. |
| Quick Rounds (Gold) | [`0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0`](https://scan-testnet.assetchain.org/address/0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0) | Live. Same code as Bitcoin. |
| Quick Rounds (Solana) | [`0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b`](https://scan-testnet.assetchain.org/address/0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b) | Live. Same code as Bitcoin. |
| Test USDC | `0xc33741fddEBeA854d265db6F9707900Efb0211a2` | 6 decimals. The only token accepted on testnet. |

Compiler: Solidity 0.8.28, optimizer enabled (200 runs), viaIR enabled.

**Retired testnet contracts:** Market Manager V3 `0x1Cdc838bfF36b3AF7b4AF0243bc01F3c3aE319D3` and the first Quick
Rounds contract `0x74faA2af3EA7b04ccf5f7B1737C7d4a36fbc3607`. They no longer take new stakes.

## Asset Chain Mainnet (chain ID 42420)

Deployed on 2–3 December 2026 and owned by the project's MPCVault multisig wallet (2 of 3 signers). Markets open to the
public at launch; until then no market is created.

| Contract | Address | Status |
| --- | --- | --- |
| Asset Oracle Verify | [`0x825Ee6844C4Ee1180f184a706cBE6fdfd950B75E`](https://scan.assetchain.org/address/0x825Ee6844C4Ee1180f184a706cBE6fdfd950B75E) | Deployed. Five validators, 3 of 5 decide. |
| Asset Oracle Markets V5 | [`0x334c3c70d2890b3A04e2841018697BA68177185b`](https://scan.assetchain.org/address/0x334c3c70d2890b3A04e2841018697BA68177185b) | Deployed. Opens at launch. |
| Proposal fee escrow | [`0x2bbccEF5F5Ef886bD7b8024381dd3030933AA111`](https://scan.assetchain.org/address/0x2bbccEF5F5Ef886bD7b8024381dd3030933AA111) | Deployed. Holds the 10 USDT proposal fee until review, then pays the treasury or refunds. |
| Quick Rounds | [`0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B`](https://scan.assetchain.org/address/0xb6Ada3E07991a5d0BcF0Ad1c21b54BAf5F2fBd5B) | Deployed. Opens at launch. See [Quick Rounds](quick-rounds.md). |
| USDT | [`0x26E490d30e73c36800788DC6d6315946C4BbEa24`](https://scan.assetchain.org/address/0x26E490d30e73c36800788DC6d6315946C4BbEa24) | 18 decimals. The only token accepted on mainnet. |

Compiler: Solidity 0.8.28, optimizer enabled (200 runs), viaIR enabled.

An earlier Market Manager V4 contract (`0xA7a1d6fd9a3A18Dae2bB88A5f5e6fb4Ff55e74e6`) was deployed on mainnet but never
opened: no market was ever created on it, and it will not be used.

## Verification and safety notes

Explorer source verification makes the contract source and compiler settings publicly inspectable. It does **not**
constitute an independent security audit, nor does it guarantee that a contract is risk-free.

Always confirm the network and address before interacting with a contract. Never use a mainnet address on testnet or
a testnet address on mainnet.

See [Mainnet Setup](mainnet-setup.md) and [Testnet Setup](testnet-setup.md) for network instructions.
