# Frequently Asked Questions

## Is Asset Oracle currently on testnet or mainnet?

Both. Mainnet runs at [assetoracleapp.xyz](https://assetoracleapp.xyz) on Asset Chain, BNB Smart Chain and Base, with real USDT. The testnet runs at [testnet.assetoracleapp.xyz](https://testnet.assetoracleapp.xyz) on the Asset Chain Enugu testnet, with free test tokens. Confirm the network label in the app before interacting.

## Are testnet tokens real money?

No. Testnet tokens have no real-world monetary value.

## Does submitting a proposal make it a live market?

No. A proposal must pass the applicable review and publication process. Confirm that the market is published on-chain before participating.

## Why does my wallet ask for approval?

Token approval allows a contract to spend a token within the allowance granted. Review the token, spender and allowance before confirming.

## Why do I need gas?

Blockchain transactions require the network's native gas token to pay transaction costs.

## Can I change my YES or NO position?

Position changes depend on the market state and contract rules. Review the market interface and transaction preview.

## When can I claim?

Claims depend on the market's closure, resolution, finalization and contract rules. Check the market status and your position.

## Can I set limits on my predictions?

Yes. In **Portfolio → Responsible play** you can set a daily stake limit, take a break (24 hours, 7 days or 30 days) or exclude yourself (6 months, 1 year or 5 years). Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours, and a break can't be ended early. The site checks them before every stake and Quick Round bet, including actions an AI assistant prepares for you on the site; the contracts don't know about them, so a transaction sent directly or through another app isn't stopped. Open predictions still settle and pay out as normal. You must be 18 or older to use Asset Oracle.

## How long do settled markets stay on the site?

30 days after a market is decided (settled, refunded or cancelled), it leaves the Markets page; each settled card shows the date. Markets in a dispute or arbitration wait until they are final. Winnings and refunds are paid out automatically, your positions stay in your Portfolio (read from the chain), and the on-chain record stays on Asset Chain for good. Developers still get the result from `/v1/outcomes`.

## Can I see amounts in my own currency or language?

Yes. Open **Settings** to choose a display currency (any of about 160, set from your country at first),
a language (English, Español, Français, Português, Kiswahili or Naijá), how odds are shown (62% or 1.6×), whether
times are in Lagos time or your own, your quick stake amounts, a data saver and hiding balances. You still pay in
USDT: other currencies are shown with "≈" as a guide, at rates from ExchangeRate-API. Market questions stay in
English for now. Settings are saved in your browser.

## Which Asset Chain token markets are there, and how are thin pools handled?

Asset Chain token markets are settled from AssetClaw Markets data: median price over 24 hours, trading volume and
number of trades over 24 hours (from each pool's hourly candles), and AssetClaw Genesis 625 NFT sales over 7 days.
The bot also opens markets on the deepest verified Asset Chain tokens automatically. No new market is opened on a token
whose pools hold less than $1,000, or that AssetClaw flags as thin, hidden, revoked or low safety: a thin pool can be
pushed for a moment, and markets settle on medians or full-day totals rather than one price.

## How do points work?

Points come when your predictions settle: 10 for each settled prediction, plus 1 per whole unit staked (up to 50),
plus 10 when your side wins. A market with stakes on both sides that is cancelled or ends INVALID earns half, without
the winning bonus; a market refunded because one side was empty earns nothing. You need to stake at least 1 unit. You also earn 5 a
day for each day in a row you predict (up to 35), 20 when someone you referred has their first prediction settle, 50
when your paid market proposal is published, and 15 for each validator vote that matches the final result. Quick
Rounds earn 2 for each round that ends UP or DOWN, plus 3 when you called it right (at most 100 a day).

Holders of 100,000+ SHALOM held through the past week (the lowest balance over the last 7 days counts), or of an
AssetClaw Genesis 625 NFT, earn double. A wallet earns at most 500 points a day. Each
month is a season with its own leaderboard; all-time points set your tier (Bronze 100, Silver 1,000, Gold 5,000,
Diamond 20,000). See yours in **Portfolio → Points**. On testnet, wallets with 5 or more settled predictions get the
**Early Tester** badge, which stays with them on mainnet. Points are not a token or cash payout.

## Where can I check a transaction?

Use the explorer for the network on which the transaction was made.

## Does a proposal fee guarantee approval?

No. Payment of a proposal fee does not guarantee approval or publication.
