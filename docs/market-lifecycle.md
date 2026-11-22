# Market Lifecycle

A market's stages in the application and its on-chain status are not always identical.

1. **Proposal:** A question and resolution criteria are submitted for consideration.
2. **Review:** The proposal is assessed for clarity, feasibility and suitable evidence. Markets generated from Asset Oracle's approved templates are checked and approved automatically; anything that fails a check, and every proposal submitted by a user, is reviewed by Asset Oracle.
3. **Approved:** The proposal has passed the relevant approval process; this does not necessarily mean it is live on-chain.
4. **Published:** The market is created and confirmed on-chain.
5. **Open:** Participants can stake before the market's closing time, subject to contract rules.
6. **Closed:** The staking period has ended and the market can be closed on-chain.
7. **Resolution voting:** Validators submit outcome and evidence-hash votes. The required consensus depends on the deployed contract version. Validators have 3 hours after close (4 hours for football and NBA), and a deadline that would fall between 22:00 and 11:00 Lagos time moves to 11:00. See [Voting window and night rule](resolution.md#voting-window-and-night-rule).
8. **Challenge/dispute:** A resolved outcome may be challenged during the configured challenge period by an eligible participant, subject to the contract's dispute rules and any required deposit.
9. **Settled:** The market is finalized on-chain after the applicable challenge process.
10. **Claim/refund:** Participants claim their payout, or receive refunds if the market is refundable or invalid, according to the contract.

On Mainnet Market Manager V4, both YES and NO sides must meet the configured minimum conditions by close; otherwise the market becomes refundable rather than proceeding to outcome resolution. The contract's status and rules govern, and older contract versions may differ.

## Other ways a market can end

- **Cancelled:** the owner can cancel a market while it is still open. Participants are refunded.
- **Resolution timeout:** if validators do not resolve a closed market before its close time plus its challenge period, anyone can make it refundable.
- **Dispute timeout:** if validators do not decide a dispute within seven days, the market becomes refundable.

What a refund includes (stake only, or stake plus trading fee) depends on the contract version and the reason. See [Fees](fees.md) and [Testnet market rules](testnet-setup.md#testnet-market-rules-market-manager-v3).

A proposal or approved item is not necessarily a published or open market. Check the market and transaction details before participating.
