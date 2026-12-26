# Fees

Always check the network and the transaction preview before staking or submitting a proposal.

Fees depend on the market contract:

- **Asset Chain mainnet** runs **Markets V7** (USDT): a 2% trading fee and a 5% settlement fee. See
  [Mainnet on Asset Chain (Markets V7)](#mainnet-on-asset-chain-markets-v7).
- **Testnet** runs **Markets V5** (test USDC): a 1% trading fee and a 10% settlement fee, described first below.
- **BNB Smart Chain and Base** (coming soon) hold **Markets V6**, with the V5 fees plus a fee creator share and the
  Position Exchange fee. See [BNB Smart Chain and Base (Markets V6)](#bnb-smart-chain-and-base-markets-v6-coming-soon).

Quick Rounds have their own, simpler fee: see [Quick Rounds](quick-rounds.md#payouts).

| Fee | Testnet (V5) | Asset Chain mainnet (V7) | BNB Smart Chain and Base (V6, coming soon) | Shared with creators, ambassadors or affiliates? |
| --- | --- | --- | --- | --- |
| Trading fee on each stake | 1% | 2% | 1% | Yes, only this fee |
| Settlement fee | 10% of the losing side | 5% of the losing side | 10% of the losing side | No |
| Position Exchange fee | none (no exchange) | 1% | 1% | No |
| Quick Rounds fee | 10% of winners' profit | 10% of winners' profit | no Quick Rounds | No |

## Market fees (Markets V5)

- **Trading fee:** 1% of the stake, charged in addition to the stake and rounded up. It is held while the market is
  open.
- **Trading-fee refund:** if a market closes without enough stakes on both YES and NO (at least 5 USDC on each side on
  testnet, 5 USDT on mainnet), it becomes refundable and everyone gets their stake **and** trading fee back. The same applies if the
  market is cancelled while open.
- **Trading-fee release:** when a market closes with both sides, the held trading fees go to the treasury. From then
  on the trading fee is not refundable, even if the market later ends as INVALID or becomes refundable; only the stake
  is returned in those cases.
- **Settlement fee:** 10% of the winners' **profit** only (the losing side's pool), fixed when the market is created.
  Every winner gets the full stake back plus 90% of their share of the losing pool. Example: you stake 2 USDT on YES,
  YES wins, and your share of the NO pool is 1 USDT; you receive 2 + 0.9 = 2.9 USDT.
- **Settlement-fee split:** 15% goes to the validators who decided the result, 85% to the treasury.
- **INVALID result:** everyone gets their stake back and no settlement fee is charged. The trading fee has already
  been released and is not refunded.
- **Dispute deposit:** set per market (testnet: 5 USDC). Returned if the result changes or the dispute times out;
  otherwise it goes to the treasury. On Markets V7 it can be larger and a timed-out dispute keeps it: see below and
  [Disputes](disputes.md).

The market's on-chain settings govern. Always check the amounts shown before you confirm.

## Mainnet on Asset Chain (Markets V7)

Everything above applies, with these differences:

- **Trading fee:** 2% of the stake, charged in addition to the stake and rounded up. It is held and refunded exactly as
  above. When it is released, 20% goes to the market's fee creator (if it has one), 40% to the rewards pot that pays
  ambassadors and affiliates, and the rest to the treasury. Whatever the rewards pot doesn't pay out goes back to the
  treasury each week. See [Ambassadors and affiliates](ambassadors.md).
- **Settlement fee:** 5% of the winners' **profit** (the losing side's pool), fixed when the market is created. The
  owner can raise it to at most 10% for new markets only. Example: you stake 2 USDT on YES, YES wins, and your share of
  the NO pool is 1 USDT; you receive 2 + 0.95 = 2.95 USDT. The split with validators is as above.
- **Dispute deposit:** 5 USDT, or 1% of the market's pool if that is more, at most 10,000 USDT. You need a stake of
  your own in the market (at least its minimum) to dispute. The deposit comes back only if the result changes; if
  the validators don't decide the dispute in time, the proposed result stands and the deposit goes to the treasury.
- **Position Exchange fee:** selling a position to another player before the result (cash out early or a limit
  order) costs 1% of the sale, taken from what the seller receives. Buyers pay no fee.
- **"Can be influenced" markets:** on markets about a number people could move themselves, this site keeps stakes small,
  usually 25 a wallet and 250 for the whole market. The market page shows the exact limits. This site and the AI
  connector apply these caps; the contract does not enforce them yet, so stakes sent from other apps can go past them.
- **Rolling parlays:** no extra fee. Each pick is an ordinary stake in its market, so each pick pays that market's 2%
  trading fee (pick 1's fee is added to your stake; later picks' fees come out of the amount that rolls on), and
  winnings carry that market's settlement fee. See [Participating in a Market](participating.md#mainnet-cash-out-trading-and-parlays).
- **Minimums:** 2 USDT stake, 5 USDT on each side by close.

## BNB Smart Chain and Base (Markets V6, coming soon)

These chains are not open yet. Their contracts keep the Markets V5 fees above (1% trading fee, 10% settlement fee),
plus:

- **Fee creator share:** when the held trading fees are released, 20% goes to the market's fee creator and the rest
  to the treasury.
- **Position Exchange fee:** 1% of a sale, paid by the seller.
- **Base stake caps:** on Base, stakes are paid in bridged USDT (Tether does not issue or redeem it on Base), so this
  site will let each wallet stake at most 50 USDT on a Base market and the whole market at most 500 USDT.
- **Minimums:** 2 USDT stake, 5 USDT on each side by close, 5 USDT dispute deposit.

## Manual proposal fees

Submitting a manual proposal may require a fixed fee of 10 tokens in the network's configured fee token. On testnet, the fee is 10 USDC (6 decimals). On mainnet, the escrow contract derives its fee as 10 whole tokens using the configured token's decimals (USDT deployment). The fee is held in escrow:

- Approved proposal: released to Treasury.
- Rejected proposal: refunded to the original payer.
- No reviewer decision within **14 days** of payment: the original payer can reclaim the full fee from the escrow contract.

Payment does not guarantee approval or publication. Confirm the token, network and amount shown before payment.

## Developer API plans

Developer API plan prices and limits are shown in the API plan endpoint and interface. Verify current prices, supported durations and payment requirements before purchasing. See [API Keys and Plans](api-keys-and-plans.md).

## Network gas

Transactions also require the network's native gas token. Gas is paid to the blockchain network, not necessarily to Asset Oracle.
