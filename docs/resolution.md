# Resolution and Evidence

Markets are resolved using the criteria stated in the market description and resolution rules. Evidence may come from data providers, public records, event results or other sources specified by the market's rules.

Evidence collection or an automated recommendation does not itself finalize a market. Validators must submit on-chain votes according to the deployed contract's requirements.

## Mainnet Market Manager V4

- Markets require **two matching validator votes** for the initial outcome.
- The initial outcome starts the market's challenge period (set per market, between 1 hour and 7 days).
- An eligible participant may dispute the result during that period, subject to contract requirements and any configured dispute bond. Each market can be disputed only once.
- A dispute is adjudicated through two matching validator votes. The decision starts a new challenge period before the market can be finalized.
- Anyone may finalize a market after the applicable challenge period has ended.
- If validators do not resolve a closed market before its close time plus the challenge period, anyone can make it refundable.

## Voting window and night rule

The challenge period is also the validators' voting window: a closed market must be resolved before its close time plus its challenge period, or it becomes refundable.

- New markets get a **3-hour** window. **Football and NBA** markets get **4 hours**, so the game can finish and its result can be collected first.
- **Night rule:** validators are not expected to vote at night (Lagos time, UTC+1). When a market's voting deadline would fall **after 22:00 or before 11:00**, the market is published with a longer challenge period, so the deadline is **11:00** that morning. Validators can then vote from 09:00. A deadline of exactly 22:00 is not moved.
- **Examples:** a football match kicking off at 21:00 closes at 20:50, and its deadline moves from 00:50 to 11:00 the next day. An NBA game tipping off at 01:30 closes at 01:25, and its deadline moves from 05:25 to 11:00.
- **Payouts come later:** the same period applies after the result as the dispute window, so markets extended by the night rule also pay out later.

Each market's challenge period is fixed when it is published and is shown in its on-chain details.

For automated evidence checks, a recommendation is not a validator vote and the worker does not itself finalize markets.

On the Enugu testnet (Market Manager V3), automated markets resolve on a single validator vote. See [Testnet market rules](testnet-setup.md#testnet-market-rules-market-manager-v3).

Contract versions differ. Check the network, deployed contract and market-specific resolution criteria.
