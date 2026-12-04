# Frequently Asked Questions

## Is Asset Oracle currently on testnet or mainnet?

The application has separate testnet and mainnet configurations. Confirm the network label in the official app before interacting.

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

Yes. In **Portfolio → Responsible play** you can set a daily stake limit, take a break (24 hours, 7 days or 30 days) or exclude yourself (6 months, 1 year or 5 years). Lowering a limit or taking a break works at once; raising or removing a limit waits 24 hours, and a break can't be ended early. The site checks them before every stake and Quick Round bet. Open predictions still settle and pay out as normal. You must be 18 or older to use Asset Oracle.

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

## Is there a bonus for SHALOM or AssetClaw NFT holders?

Yes. If your wallet holds at least 50,000 SHALOM, or an AssetClaw Genesis 625 NFT, open **Portfolio → Holder bonus**
and tap **Claim holder bonus**. You then get the 1% trading fee back on your first 10 predictions. Hold both and you get
both: 10 for SHALOM and 10 more for the NFT. You stake as normal; the refunds are sent to your wallet in USDT once a
week, as long as you still hold. Each bonus can be claimed once per wallet, and a monthly budget applies.

## Where can I check a transaction?

Use the explorer for the network on which the transaction was made.

## Does a proposal fee guarantee approval?

No. Payment of a proposal fee does not guarantee approval or publication.
