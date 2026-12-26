# Disputes

On Asset Oracle Markets V5 (testnet) and V7 (Asset Chain mainnet), a participant with a position in the market can
dispute a proposed result once, during the market's dispute window. On Markets V7 the participant needs a stake of
their own in the market, at least its minimum (a position bought or moved in doesn't count).

## Before disputing

- Review the market question and resolution criteria.
- Check the evidence cited for the proposed result.
- Make sure the concern relates to the stated criteria.
- Check the dispute deposit for that market. Testnet: 5 USDC. Asset Chain mainnet: 5 USDT, or 1% of the market's pool
  if that is more, at most 10,000 USDT. The market page shows it before you confirm.
- Act quickly: markets published since December 13, 2026 have a 1-hour dispute window. See
  [Resolution and Evidence](resolution.md#dispute-window).

## Dispute process

1. A participant files a dispute before the dispute window ends, with a fingerprint of their evidence. Only one
   dispute can be filed per market.
2. The participant pays the dispute deposit.
3. The five validators are alerted at once and vote again, in a fresh round. The aim is to decide within 48 hours;
   validators get a reminder halfway, and an overdue dispute is raised with the admin.
4. Three matching votes decide the dispute (or INVALID if the votes split). A new dispute window then runs before the
   result can be made final. No further dispute can be filed.
5. If the result changes, the deposit is returned. If the original result is upheld, the deposit goes to the
   treasury.
6. If the validators do not decide the dispute within **seven days**:
   - **Testnet (Markets V5):** the market ends as INVALID: everyone gets their stake back and the deposit is returned.
   - **Asset Chain mainnet (Markets V7):** the proposed result stands and the market settles on it. The deposit goes
     to the treasury, as when a result is upheld.

Returned deposits are credited to the disputant in the contract and withdrawn from it.

Filing a dispute does not guarantee a change of outcome. Quick Rounds cannot be disputed: their result comes from
recorded prices (see [Quick Rounds](quick-rounds.md)).
