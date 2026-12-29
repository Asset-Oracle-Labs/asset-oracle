# Asset Oracle Enugu Testnet Tester Guide

Asset Oracle is open for **testnet-only** participation at [testnet.assetoracleapp.xyz](https://testnet.assetoracleapp.xyz).
You can play every market type: YES/NO markets on crypto, sports, RWA, economics and regional events
(testnet opens the full market set, with new markets every day), and **Quick Rounds**, 5-minute up/down rounds on Bitcoin, Ethereum, Gold, Solana, BNB, Zcash, HYPE, XRP and Pi Network. All staking uses the Enugu testnet USDC
contract. Test tokens have no real-world value. (Mainnet, with real USDT, runs separately at
[assetoracleapp.xyz](https://assetoracleapp.xyz).)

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

1. Open [faucet.assetchain.org](https://faucet.assetchain.org), paste your wallet address and tap **Start Mining RWA**
   until you have at least 0.2 RWA for gas, then tap **Claim**. ([assetclaw.xyz/testnet](https://assetclaw.xyz/testnet) is another option.)
2. On Asset Oracle, connect your test wallet.
3. On the Portfolio page, tap **Get 100 test USDC** (you can claim again every 24 hours).
4. If either is unavailable, ask the testnet administrator.

Approved test USDC for this deployment: Asset Oracle Test USDC (tUSDC) `0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF`
(6 decimals). Never use a different token address.

## 3. Play a Quick Round

1. Open **Markets → Quick Rounds**.
2. Pick a coin (Bitcoin, Ethereum, Gold, Solana, BNB, Zcash, HYPE, XRP or Pi Network). On the **Live** tab, choose **UP** or **DOWN** and enter 1 to 100 USDC.
3. Approve the exact USDC amount in your wallet if asked, then confirm the bet.
4. Watch the round go live when it locks, and the result about 5 minutes later.
5. On the **Settled** tab, tap **Collect all** to claim wins and refunds.

How payouts, refunds and prices work: [Quick Rounds](quick-rounds.md).

## 4. Take a YES/NO position

1. Open **Markets → Browse** and pick a live market.
2. Read its question, rules and closing time, then choose **YES** or **NO** and enter at least 2 USDC.
3. Approve the USDC (stake plus the 1% trading fee) and confirm.
4. After the result is final, claim from **Portfolio → Claims**.

## Safety and known limitations

- Use a test wallet and testnet assets only. Never send mainnet assets to testnet contracts.
- Only the configured test USDC is accepted.
- YES/NO markets are decided by five validators (3 matching votes) after they close, then a short dispute window runs
  before you can claim from **Portfolio → Claims**. See [Resolution and Evidence](resolution.md).
- If a transaction confirms but the app does not refresh, check the explorer before retrying.
- Settled and refunded markets leave the market lists 7 days after they close, and the site 30 days after they are decided; your positions stay in Portfolio.
