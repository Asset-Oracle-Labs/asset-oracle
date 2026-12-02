# Asset Oracle Enugu Testnet Tester Guide

Asset Oracle is open for **testnet-only** participation at [testnet.assetoracleapp.xyz](https://testnet.assetoracleapp.xyz).
Testing currently focuses on **Quick Rounds**, 5-minute Bitcoin up/down rounds. All staking uses the Enugu testnet USDC
contract. Test tokens have no real-world value.

## 1. Add Asset Chain Enugu testnet

Use these network settings in MetaMask or another EVM-compatible wallet:

- Network name: Asset Chain Enugu Testnet
- RPC: `https://enugu-rpc.assetchain.org`
- Chain ID: `42421`
- Native currency: `RWA`
- Explorer: [scan-testnet.assetchain.org](https://scan-testnet.assetchain.org)

Official network setup guide: [Asset Chain documentation](https://docs.assetchain.org/general-info/add-asset-chain).
MetaMask and Rabby work well on testnet. Some wallets (for example Zerion) cannot sign on this testnet; the site
shows "Wallet unsupported. Try MetaMask." if that happens.

## 2. Get test gas and test USDC

1. Open [assetclaw.xyz/testnet](https://assetclaw.xyz/testnet) (or tap **Claim test gas and USDC here** on the
   Portfolio page) and claim test RWA for gas and test USDC.
2. On Asset Oracle, connect your test wallet.
3. If the faucet is unavailable, ask the testnet administrator.

Approved test USDC for this deployment: `0xc33741fddEBeA854d265db6F9707900Efb0211a2` (6 decimals). Never use a
different token address.

## 3. Play a Quick Round

1. Open **Markets**. Quick Rounds opens first.
2. On the **Live** tab, choose **UP** or **DOWN** and enter 1 to 100 USDC.
3. Approve the exact USDC amount in your wallet if asked, then confirm the bet.
4. Watch the round go live when it locks, and the result about 5 minutes later.
5. On the **Settled** tab, tap **Collect all** to claim wins and refunds.

How payouts, refunds and prices work: [Quick Rounds](quick-rounds.md).

## Safety and known limitations

- Use a test wallet and testnet assets only. Never send mainnet assets to testnet contracts.
- Only the configured test USDC is accepted.
- Normal YES/NO markets (Browse) are paused on testnet while Quick Rounds are tested; new ones are not being created.
- If a transaction confirms but the app does not refresh, check the explorer before retrying.
