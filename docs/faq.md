# Frequently Asked Questions

## Is Asset Oracle currently on testnet or mainnet?

Both. Mainnet runs at [assetoracleapp.xyz](https://assetoracleapp.xyz) on Asset Chain, with real USDT; BNB Smart Chain and Base are coming soon. The testnet runs at [testnet.assetoracleapp.xyz](https://testnet.assetoracleapp.xyz) on the Asset Chain Enugu testnet, with free test tokens. Confirm the network label in the app before interacting.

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

30 days after a market is decided (settled, refunded or cancelled), it leaves the Markets page; each settled card shows the date. Markets in a dispute or arbitration wait until they are final. Winnings and refunds are paid out automatically, your positions stay in your Portfolio (read from the chain), and the on-chain record stays for good on the chain where the market ran. Developers still get the result from `/v1/outcomes`.

## Can I see amounts in my own currency or language?

Yes. Open **Settings** to choose a display currency (any of about 160, set from your country at first),
a language (English, Español, Français, Português, Kiswahili or Naijá), how odds are shown (62% or 1.6×), whether
times are in Lagos time or your own, your quick stake amounts, a data saver and hiding balances. You still pay in
USDT: other currencies are shown with "≈" as a guide, at rates from ExchangeRate-API. Market questions stay in
English for now. Settings are saved in your browser.

## Which Asset Chain token markets are there, and how are thin pools handled?

Asset Chain token markets are settled from AssetClaw Markets data: median price over 24 hours, trading volume and
number of trades over 24 hours (from each pool's hourly candles), new AssetClaw Genesis 625 mints over 7 days,
AssetClaw's Asset Chain Pulse, and trades of $500 or more. The bot also opens markets on the deepest verified Asset
Chain tokens automatically. SHALOM and WNT need at least $500 in their pools, both when a market opens and when it
settles. Other tokens need at least $1,000, and no market opens on a token that AssetClaw flags as thin. No token that
AssetClaw marks hidden, revoked or low safety gets a market. A thin pool can be pushed for a moment, so markets settle
on medians or full-day totals rather than one price. Markets on a number people could move are labelled
**Can be influenced** and keep stakes small.

## Can I get alerts on Telegram?

On mainnet, yes. Open **Portfolio**, tap **Connect Telegram** on the "Get alerts on Telegram" card, and tap **Start**
in the bot chat. You get a private message when your markets close, settle, pay out or become
refundable. The Asset Oracle Telegram channel also posts today's biggest question, the market of the day and the
week's top predictors.

## What does 0.₈16065 mean?

It is a short way to write a very small number: the small 8 is the count of zeros after the point, so 0.₈16065 is
0.0000000016065. The market's rule always keeps the full number.

## How soon can I claim after a result?

For markets published since December 13, 2026, the dispute window is 1 hour, so winners can claim about an hour after
the validators' result, if nobody disputes it. Older markets keep the window they were created with. See
[Resolution and Evidence](resolution.md#dispute-window).

## How do points work?

Points come when your predictions settle: 10 for each settled prediction, plus 1 per whole unit staked (up to 50),
plus 10 when your side wins. A market with stakes on both sides that is cancelled or ends INVALID earns half, without
the winning bonus; a market refunded because one side was empty earns nothing. You need to stake at least 1 unit. You also earn 5 a
day for each day in a row you predict (up to 35), 20 when someone you referred has their first prediction settle, 50
when your paid market proposal is published, and 15 for each validator vote that matches the final result. Quick
Rounds earn 2 for each round that ends UP or DOWN, plus 3 when you called it right (at most 100 a day). When
someone fills a limit order you placed on the position exchange, you earn 10, plus 1 per whole USDT they paid (up to
20 more); filling your own order earns nothing.

Holders of 100,000+ SHALOM held through the past week (the lowest balance over the last 7 days counts), or of an
AssetClaw Genesis 625 NFT, earn double. A wallet earns at most 500 points a day. Each
month is a season with its own leaderboard; all-time points set your tier (Bronze 100, Silver 1,000, Gold 5,000,
Diamond 20,000). See yours in **Portfolio → Points**. On testnet, wallets with 5 or more settled predictions get the
**Early Tester** badge, which stays with them on mainnet.

Your testnet points also carry over to mainnet when it switches on: they count toward your all-time points and tier
there, but not toward the monthly season board, so the first mainnet season starts at zero for everyone. Nothing else
from testnet carries over. Points are not a token or cash payout.

## Where can I check a transaction?

Use the explorer for the network on which the transaction was made.

## Does a proposal fee guarantee approval?

No. Payment of a proposal fee does not guarantee approval or publication.
