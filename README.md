# Asset Oracle

Frontend for **Asset Oracle**, a prediction-market and real-world-data oracle on Asset Chain. Users play 5-minute **Quick Rounds** (Bitcoin, Ethereum, Gold, Solana, BNB, Zcash, HYPE, XRP, Pi Network; RWA soon), browse YES/NO markets, propose new markets, and track their portfolio and referrals. Admin and validator dashboards handle market approval, evidence review, voting, contract ownership and pausing.

> **Mainnet live on Asset Chain, testnet live on Enugu.** Mainnet (chain ID `42420`, real USDT) runs the contract set
> deployed on 26 December 2026 (Markets V7, Verify V2 and the rest, owned by a 48-hour owner timelock); its Quick Rounds
> are paused for now, and BNB Smart Chain and Base show "coming soon" until each is released in
> `src/config/chainRelease.ts`. The **Enugu testnet** (chain ID `42421`) runs Markets V5 and Quick Rounds with test
> tokens that have no real-world value.

- Mainnet app: https://assetoracleapp.xyz
- Testnet app: https://testnet.assetoracleapp.xyz
- Documentation: https://docs.assetoracleapp.xyz (source in [`docs/`](docs/), synced to GitBook)
- Backend API and contracts: [Asset-Oracle-Labs/asset-oracle-backend](https://github.com/Asset-Oracle-Labs/asset-oracle-backend)
- Tester guide: [docs/TESTNET-TESTER-GUIDE.md](docs/TESTNET-TESTER-GUIDE.md)

## Tech stack

React 19, TypeScript, Vite, wagmi + viem, RainbowKit (Reown / WalletConnect), TanStack Query.

## Getting started

Requires Node.js 22.

```bash
npm install
cp .env.example .env   # then fill in the values below
npm run dev            # http://localhost:5173
```

### Environment variables

These are read at **build time**: after changing one in the hosting settings, redeploy the site.

| Variable | Purpose |
| --- | --- |
| `VITE_NETWORK` | `testnet` (default) or `mainnet`. Picks chain, token, explorer, contract and copy. See [Networks](#networks). |
| `VITE_REOWN_PROJECT_ID` | Public Reown Cloud project ID used for WalletConnect. |
| `VITE_API_URL` | Backend API base URL. Testnet defaults to the hosted testnet backend; **required** on mainnet. |
| `VITE_ADMIN_WALLET_ADDRESSES` | Comma-separated public admin wallet addresses (UI gating only; the backend enforces real permissions). |
| `VITE_TESTNET_MARKET_MANAGER_ADDRESS` | **Required** exact Enugu V5 market manager for this deployment. No source-code fallback. |
| `VITE_TESTNET_QUICK_ROUNDS_ADDRESS` | Testnet Quick Rounds for Bitcoin (`0x5e54d2A7954f6C9bcA4cF6a22aEAb765A75b25Ef`). Unset hides Quick Rounds. |
| `VITE_TESTNET_QUICK_ROUNDS_START_BLOCK` | Optional: block the Quick Rounds contract was deployed in (history is read from there). Known for the live contracts. |
| `VITE_TESTNET_QUICK_ROUNDS_ETH_ADDRESS`, `_GOLD_ADDRESS`, `_SOL_ADDRESS`, `_BNB_ADDRESS` | Testnet Quick Rounds for Ethereum (`0x3c69A78e214A06c17a7ef8c29edeF07b711C9b8c`), Gold (`0x7d786a9E308012DfFA8500086f8F070170D18B2E`), Solana (`0x3CdDDDeDddAEBd8099838D7335daE66005A7129A`) and BNB (`0x8E5D1C8b89f1e9f5eD61c788F1Dce2D4903b4b6f`). Each set adds that asset to the Quick Rounds picker. |
| `VITE_TESTNET_QUICK_ROUNDS_ETH_START_BLOCK`, `_GOLD_START_BLOCK`, `_SOL_START_BLOCK`, `_BNB_START_BLOCK` | Optional deploy blocks; the live contracts' blocks are built in. |
| `VITE_TESTNET_QUICK_ROUNDS_ZEC_ADDRESS`, `_HYPE_ADDRESS`, `_XRP_ADDRESS`, `_PI_ADDRESS` (+ `_START_BLOCK`) | Testnet Quick Rounds for Zcash, HYPE, XRP and Pi Network. |
| `VITE_MARKET_MANAGER_ADDRESS`, `VITE_QUICK_ROUNDS_ADDRESS` | Mainnet contracts. The market contract is **required** on mainnet. The other mainnet contracts on each chain (Verify, Position Exchange, Parlay, Results, USDT) are in `src/config/productionChainRegistry.ts`, and the Agent Allowance in `src/config/agentAllowance.ts`. |
| `VITE_QUICK_ROUNDS_ETH_ADDRESS`, `_GOLD_ADDRESS`, `_SOL_ADDRESS`, `_BNB_ADDRESS`, `_ZEC_ADDRESS`, `_HYPE_ADDRESS`, `_XRP_ADDRESS`, `_PI_ADDRESS` (+ `_START_BLOCK`) | Mainnet Quick Rounds for the other assets. Mainnet has no built-in addresses: an asset without one does not show. The live addresses are listed in [docs/verified-contracts.md](docs/verified-contracts.md). |

All network values live in `src/config/network.ts`.

### Networks

The same code builds two separate sites:

| | `VITE_NETWORK=testnet` (default) | `VITE_NETWORK=mainnet` |
| --- | --- | --- |
| Chain | Asset Chain Enugu testnet, 42421 | Asset Chain mainnet, 42420 |
| Token | Asset Oracle Test USDC (tUSDC) `0x5f7277C83fDbB55D04aa86cef530fF606D8E5dEF` (6 decimals) | USDT `0x26E4…Ea24` (decimals read on-chain before the app renders) |
| Proposal fee | 10 USDC | 10 USDT |
| Market contract | `VITE_TESTNET_MARKET_MANAGER_ADDRESS` (required; no fallback) | `VITE_MARKET_MANAGER_ADDRESS` |
| API | `VITE_API_URL` or the hosted testnet backend | `VITE_API_URL` (no fallback) |
| Site | testnet.assetoracleapp.xyz | assetoracleapp.xyz |

`npm run build` refuses to build if the active network's API or market-manager configuration is missing, so a site cannot quietly select a stale manager address.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Type-check and build to `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm test` | Run the unit tests in `tests/` (Node's built-in test runner, no extra packages; needs Node 22.18+). CI runs them on every pull request. |

## Project layout

```
src/
  pages/        Top-level pages (Home, Markets, Account, Referrals, ...)
  components/   UI components, admin/validator dashboards, on-chain actions
  markets/      Market API client
  contracts/    Contract addresses and ABIs
  config/       Environment and chain configuration
  hooks/, utils/
docs/           Public documentation (GitBook source; see docs/SUMMARY.md) and testnet runbooks
```

## Documentation

The public docs at https://docs.assetoracleapp.xyz are built from [`docs/`](docs/) via GitBook Git Sync. Edit the Markdown files here and merge to `main`; GitBook picks up the change automatically. Navigation is defined in [`docs/SUMMARY.md`](docs/SUMMARY.md) and site settings in [`docs/gitbook-docs.yaml`](docs/gitbook-docs.yaml).

## Deployment

| Site | Host | How |
| --- | --- | --- |
| testnet.assetoracleapp.xyz | Render static site | `render.yaml`: build with `npm run build`, publish `dist/`, all routes rewritten to `index.html`, security headers. |
| assetoracleapp.xyz | Cloudflare Workers (`wrangler.jsonc`) | Same build. `scripts/cloudflare-postbuild.mjs` writes `dist/_headers` from `render.yaml`, so both sites send the same security headers (CSP, X-Frame-Options, HSTS …). |

Both score A+ on securityheaders.com. If a wallet stops working after a deploy, check the browser console for a
"Content Security Policy" message.

## Security

See [SECURITY.md](SECURITY.md). Never commit `.env` files, private keys or recovery phrases.

## Interface rules (owner's decisions, 5 Dec 2026)

- **One card size.** Every market card (all markets, each category, market of the day, headlines, Portfolio
  positions) is the Regional card's size: `min(92vw, 360px)` × `265px`, on phone and PC. Content is shrunk to fit by
  `useFitCards` (CSS `zoom` per card); nothing is removed or moved. Only the **Closing soon** strip keeps its own
  small cards.
- **Regional cards** (`RegionalCard.tsx`): type and place, question, the latest reading against the line, YES / NO,
  status and closing time. Readings come from the backend's `/api/markets/public/regional-readings` (display only).
- **YES / NO on open cards** open the market with that side picked (`?side=yes|no`) and bring the amount box into view.
- **No installable app** (22 Dec 2026): no install bar, no app manifest, and `public/sw.js` only removes the old
  service worker and its saved files from browsers that installed it earlier.
- **Tap effect** (`utils/tapRipple.ts`): a ripple from the finger, clipped to the button, link, card or tab tapped;
  the browser's grey tap flash is off. Off for reduced motion.
- **Browse markets top** (6 Dec 2026): search and **Filters** first (Status, When it closes, Sort by in a panel that
  drops down under the button, `FilterSheet.tsx`), then category chips (All, Digital Assets, Sports, RWA, Economics,
  Regional) and their sub-chips, then "N markets" with removable filter tags and the sort.
- **Right now row** (`RightNowRail.tsx`), main Browse view only: tabs Closing soon, Market of the day (with headline
  markets) and Your markets (the connected wallet's open bets). Red glowing under 30 min, orange under 1 h, yellow
  under a day. No YES / NO on these cards, so long questions show in full (up to four lines). Replaces the old
  Market of the day, Headline markets and Closing soon blocks.
- **Markets sections**: Quick Rounds, Range markets (every range market set, open and settled), Browse markets, Track record. **Propose a market**
  is the first tab of My Proposals (`/my-proposals/propose`); the old `/markets/propose` link goes there.
- **Regional cards** each have their type's colour and drawing (rain, heat, air, waves, river, quakes, fires, Wikipedia).
- **RWA**: always written "RWA", never "Real World Assets".
- **Theme** (Settings → Theme: Light, Dark, Same as my device; **Light is the default** since 6 Dec 2026). The Light theme is generated
  from the stylesheets: after changing any CSS run `npm run theme:light` (a test fails when `src/theme-light.css` is stale).
- **Quick Rounds** (`QuickRoundsPanel.tsx`, `config/quickRoundsAssets.ts`): BTC / ETH / Gold / SOL / BNB / Zcash / HYPE / XRP / Pi picker (RWA shows as Soon), each asset
  in its own colour (Bitcoin orange, Ethereum blue, gold, Solana purple-to-green, BNB yellow). The Live tab opens with the
  picked coin's own live price chart (`QuickRoundsChart.tsx`, TradingView Lightweight Charts, loaded only on Quick Rounds),
  fed by `hooks/usePriceFeed.ts` straight from Coinbase (Binance if Coinbase can't be reached). Stake cards show the start,
  end and current prices with the move.
