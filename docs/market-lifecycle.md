# Market Lifecycle

A market's stages in the application and its on-chain status are not always identical.

1. **Proposal:** A question and resolution criteria are submitted for consideration.
2. **Review:** The proposal is assessed for clarity, feasibility and suitable evidence. Markets generated from Asset Oracle's approved templates are checked and approved automatically; anything that fails a check, and every proposal submitted by a user, is reviewed by Asset Oracle.
3. **Approved:** The proposal has passed the relevant approval process; this does not necessarily mean it is live on-chain.
4. **Published:** The market is created and confirmed on-chain.
5. **Open:** Participants can stake before the market's closing time, subject to contract rules.
6. **Closed:** The staking period has ended and the market can be closed on-chain.
7. **Resolution voting:** the market asks Asset Oracle Verify for the result. Five validators vote with an outcome and an evidence fingerprint; three matching votes propose the result (48 hours at most, otherwise INVALID). See [Resolution and Evidence](resolution.md).
8. **Dispute window:** a proposed result may be disputed once by a participant during the market's dispute window (1 hour for markets published since December 13, 2026), with a deposit. See [Disputes](disputes.md).
9. **Settled:** The market is finalized on-chain after the applicable challenge process.
10. **Claim/refund:** Participants claim their payout, or receive refunds if the market is refundable or invalid, according to the contract.
11. **Removed from the site:** 30 days after a market is decided (settled, refunded or cancelled), it leaves the Markets page; each settled card shows the date. Positions stay in your Portfolio, the on-chain record stays on the chain where the market ran, and the result stays in the API's `/v1/outcomes`. Markets in a dispute or arbitration wait until they are final.

Both YES and NO must meet the minimum on each side by close (testnet: 5 USDC; mainnet: 5 USDT); otherwise the market becomes refundable in full, trading fee included, and no result is needed.

## Other ways a market can end

- **Cancelled:** the owner can cancel a market while it is still open. Participants are refunded.
- **No result:** if validators do not reach three matching votes within 48 hours, the result becomes INVALID and stakes are returned. If a market still has no final result 30 days after closing, anyone can make it refundable.
- **Dispute timeout:** if validators do not decide a dispute within seven days, the market ends as INVALID and stakes are returned.

What a refund includes (stake only, or stake plus trading fee) depends on the reason. See [Fees](fees.md).

A proposal or approved item is not necessarily a published or open market. Check the market and transaction details before participating.
