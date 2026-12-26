# Participating in a Market

## Before staking

- Connect an EVM-compatible wallet on the network required by the market.
- Confirm the market is published and check its on-chain status.
- Review the question, resolution criteria and closing time.
- Make sure you hold the market's accepted token and sufficient network gas.
- Review the minimum stake and any fee shown for the market.

## Taking a position

1. Open the market.
2. Select **YES** or **NO**.
3. Enter the stake amount.
4. Review the trading fee and total amount due.
5. Review any token-approval request and transaction details.
6. Confirm the transaction in your wallet.
7. Verify the transaction and position after it confirms.

The trading fee is charged **in addition to** the stake and rounded up: 2% on Asset Chain mainnet (Markets V7) and
1% on testnet (Markets V5). The approval and stake transaction must cover the stake plus fee. The fee is held while the market is open; if the market closes without
enough stakes on both sides, or is cancelled while open, the stake and the trading fee are refunded. See
[Fees](fees.md) for other cases.

For 5-minute rounds on Bitcoin, Ethereum, Gold, Solana, BNB, Zcash, HYPE, XRP and Pi Network, see [Quick Rounds](quick-rounds.md).

The minimum stake (testnet: 2 USDC; mainnet: 2 USDT), the minimum on each side (testnet: 5 USDC; mainnet: 5 USDT) and other settings are fixed per market. Validator wallets cannot stake on any market.

Some markets carry stake caps: markets labelled **Can be influenced** (usually 25 a wallet and 250 for the whole
market). Once Base opens, every market there will be capped too (50 USDT a wallet, 500 USDT a market). The market page shows the limit. This site
and the AI connector apply these caps; the contract does not enforce them yet.

## Mainnet: cash out, trading and parlays

These run on mainnet, on Asset Chain (Markets V7). They are not on testnet.

- **Cash out early:** on a market page, **Cash out now** sells your position to another player before the result.
  The seller pays a 1% fee from what they receive; buyers pay none.
- **Trade at your own price:** **Sell at my price** and **Buy at my price** place an order that waits until another
  player takes it. Your open orders are listed under **Your open orders**, and you can cancel them. Every trade is
  between two wallets: the contracts never take a side. Buying a position counts towards your play limits like a stake.
- **Rolling parlays:** **Add to a parlay** on 2 to 5 markets that close one after another, then **Place parlay**.
  Your stake goes into pick 1; when it wins, its whole payout rolls into pick 2, and so on. One losing pick ends the
  parlay. A refunded pick rolls its refund on. If the next market has already closed when a pick settles, the parlay
  ends and its value is paid out. Follow them in **Portfolio → My parlays** and tap **Withdraw** once a parlay is done.
  There is no house side: every payout comes from the markets themselves.

## Let your AI act within limits (mainnet)

On Asset Chain mainnet you can give your own AI agent an allowance: a daily budget, a cap per action and per market,
the actions it may take (such as staking or Quick Rounds bets) and how many days it lasts. You confirm it once in your
wallet and can cancel it any time; your money stays in your wallet until the agent acts, and what it buys is yours.
Set it up under **Agents → Set up or manage an allowance**. Contract: Agent Allowance in
[Verified Contracts](verified-contracts.md).

## Telegram alerts (mainnet)

On mainnet, **Portfolio → Get alerts on Telegram** links your wallet to the Asset Oracle alerts bot. Tap **Connect Telegram**, sign in with your wallet, then tap **Start** in the bot chat. You then get
a private message when one of your markets closes, settles, pays out or becomes refundable. Turn it off on the same
card. The Asset Oracle Telegram channel also posts today's biggest question, the market of the day and the week's top
predictors.

## Play limits

In Portfolio, under Responsible play, you can set a daily stake limit, take a break or exclude yourself. These limits
are applied by the Asset Oracle website, including to actions an AI assistant prepares for you there. The contracts do
not know about them, so a transaction sent to a contract directly or through another app is not stopped.

A transaction may require token approval before staking. Approval and staking are separate wallet transactions in many cases.

## Risks

Prediction markets involve risk. Outcomes depend on the market's resolution criteria and settlement rules. Only use assets you understand and never share wallet recovery phrases or private keys.
