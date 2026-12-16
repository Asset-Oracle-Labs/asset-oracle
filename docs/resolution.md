# Resolution and Evidence

Markets are resolved using the criteria stated in the market description and resolution rules. Evidence may come from
data providers, public records, event results or other sources specified by the market's rules.

Evidence collection or an automated recommendation does not itself decide a market. Results are decided by
validators voting on-chain through **Asset Oracle Verify**.

## How a result is decided (Markets V5 and V6 with Asset Oracle Verify)

1. When a market closes with stakes on both sides, it asks Asset Oracle Verify for the result.
2. Five validators review the evidence and vote YES, NO or INVALID, each with a fingerprint of the evidence they used.
3. **Three matching votes** (same outcome and same evidence fingerprint) propose the result.
4. If the votes split so that no outcome can reach three, **INVALID** is proposed at once.
5. If three matching votes are not reached within **48 hours**, anyone can propose INVALID.
6. The proposed result then waits out the market's **dispute window**. A participant may dispute once during it; see
   [Disputes](disputes.md).
7. After the window, anyone can make the result final, and winners can claim.

A validator can never vote on a market it holds a position in, and validator wallets cannot stake. Validators can see
a market under **Review & vote** before its result time, but they can only vote once that time has passed, and the
evidence for a day market is collected only after the day it measures has ended.

### Telegram alerts for validators

The validators' Telegram group is told about every market waiting under **Review & vote**, including markets that
**validators decide by hand** (a human-validation or official-release rule, which get no bot recommendation). Once such a
market's vote opens on-chain, the group gets one "needs your decision" message for it, and the 1-hour reminder before
the vote runs out. When a validator saves a source link for a vote, the site accepts the market's shared evidence
fingerprint, so validators who agree get matching votes.

## Dispute window

Each market's dispute window is fixed when it is published and shown in its on-chain details.

- **New markets (from December 13, 2026): 1 hour** for every market, day or night, on testnet and mainnet. This is the
  shortest window the contracts allow. Validators already have up to 48 hours to vote, so the window only needs to
  cover a dispute after their result. Winners can claim about an hour after the result is proposed.
- **Markets published before then** keep the window they were created with: 3 hours for most markets, 4 hours for
  football and NBA, 6 hours for NFL and tennis, 24 hours for official announcements such as FRED figures, and a longer
  window for markets that closed late at night (Lagos time, UTC+1).

## Safety net

If a market still has no final result **30 days** after it closed, anyone can make it refundable, and every participant
gets their stake back.

For automated evidence checks, a recommendation is not a validator vote, and the bot never chooses an outcome.

Quick Rounds are different: their result comes from recorded prices (Bitcoin, Ethereum, Gold, Solana or BNB), not from validators. See
[Quick Rounds](quick-rounds.md).
