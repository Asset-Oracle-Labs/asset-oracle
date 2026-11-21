# Disputes

Disputes follow the rules of the market and its deployed contract. On Mainnet Market Manager V4, a dispute must be filed by a participant who has a position in the market during the challenge period.

## Before disputing

- Review the market question and resolution criteria.
- Check the evidence cited for the proposed outcome.
- Make sure the concern relates to the stated criteria.
- Review the dispute-bond amount configured for that market, if any.

## Mainnet V4 dispute process

1. A participant files a dispute before the challenge period ends. Only one dispute can be filed per market.
2. The participant pays the configured dispute bond, if one is required.
3. The market enters arbitration and validators vote on the challenged result.
4. Two matching validator votes determine the dispute outcome.
5. If the validators change the result, the dispute bond is returned. If they uphold the challenged result, the bond is forfeited to the treasury.
6. After the dispute decision, a new challenge period runs; the market can be finalized once it ends. No further dispute can be filed.
7. If the validators fail to decide within seven days of the dispute being filed, the market becomes refundable and the bond is returned to the disputant.

Returned bonds are credited to the disputant in the contract and withdrawn from it.

The Enugu testnet (Market Manager V3) follows the same dispute process. Filing a dispute does not guarantee a change of outcome.
