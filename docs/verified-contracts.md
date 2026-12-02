# Verified Contracts

This page lists Asset Oracle's official contract deployments. The source code of each has been verified on the Asset
Chain explorer for its network.

## Asset Chain Enugu Testnet (chain ID 42421)

| Contract | Address | Status |
| --- | --- | --- |
| Asset Oracle Verify | [`0x0AA49939B48639A34b78514f330B1CCFb2510290`](https://scan-testnet.assetchain.org/address/0x0AA49939B48639A34b78514f330B1CCFb2510290) | Live. Five validators, 3 of 5 decide. |
| Asset Oracle Markets V5 | [`0x3636eb0cFB9C5D335A8907F31a7b98E78e25e08d`](https://scan-testnet.assetchain.org/address/0x3636eb0cFB9C5D335A8907F31a7b98E78e25e08d) | Live; new markets are paused while testing focuses on Quick Rounds. |
| Quick Rounds | [`0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2`](https://scan-testnet.assetchain.org/address/0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2) | Live. See [Quick Rounds](quick-rounds.md). |
| Test USDC | `0xc33741fddEBeA854d265db6F9707900Efb0211a2` | 6 decimals. The only token accepted on testnet. |

Compiler: Solidity 0.8.28, optimizer enabled (200 runs), viaIR enabled.

**Retired testnet contracts:** Market Manager V3 `0x1Cdc838bfF36b3AF7b4AF0243bc01F3c3aE319D3` and the first Quick
Rounds contract `0x74faA2af3EA7b04ccf5f7B1737C7d4a36fbc3607`. They no longer take new stakes.

## Asset Chain Mainnet (chain ID 42420)

Mainnet will run Asset Oracle Verify, Markets V5 and Quick Rounds, with USDT. They are not deployed yet; this page
will list their addresses once they are.

An earlier Market Manager V4 contract (`0xA7a1d6fd9a3A18Dae2bB88A5f5e6fb4Ff55e74e6`) was deployed on mainnet but never
opened: no market was ever created on it, and it will not be used.

## Verification and safety notes

Explorer source verification makes the contract source and compiler settings publicly inspectable. It does **not**
constitute an independent security audit, nor does it guarantee that a contract is risk-free.

Always confirm the network and address before interacting with a contract. Never use a mainnet address on testnet or
a testnet address on mainnet.

See [Mainnet Setup](mainnet-setup.md) and [Testnet Setup](testnet-setup.md) for network instructions.
