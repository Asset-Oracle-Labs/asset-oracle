# Resolution and Evidence

Markets are resolved using the criteria stated in the market description and resolution rules. Evidence may come from data providers, public records, event results or other sources specified by the market's rules.

Evidence collection or an automated recommendation does not itself finalize a market. Validators must submit on-chain votes according to the deployed contract's requirements.

## Mainnet Market Manager V4

- Markets require **two matching validator votes** for the initial outcome.
- The initial outcome starts the configured challenge period.
- An eligible participant may dispute the result during that period, subject to contract requirements and any configured dispute bond.
- A dispute is adjudicated through two matching validator votes.
- Anyone may finalize a market after the applicable challenge process, as permitted by the contract.

For automated evidence checks, a recommendation is not a validator vote and the worker does not itself finalize markets.

Contract versions differ. Check the network, deployed contract and market-specific resolution criteria.
