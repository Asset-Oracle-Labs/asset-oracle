# Asset Oracle

Frontend for **Asset Oracle**, a prediction-market and real-world-data oracle on Asset Chain. Users play 5-minute **Quick Rounds** (Bitcoin, Ethereum, Gold, Solana, BNB), browse YES/NO markets, propose new markets, and track their portfolio and referrals. Admin and validator dashboards handle market approval, evidence review, voting, contract ownership and pausing.

> **Testnet live, mainnet in preparation.** The app runs on the Asset Chain **Enugu testnet** (chain ID `42421`), with YES/NO markets and Quick Rounds. Test tokens have no real-world value.

- Live app: https://testnet.assetoracleapp.xyz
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
| `VITE_TESTNET_QUICK_ROUNDS_ADDRESS` | Testnet Quick Rounds contract (v2: `0x8476E5dE5f083b3547A1F7f5D1a84C348B5984b2`). Unset hides Quick Rounds. |
| `VITE_TESTNET_QUICK_ROUNDS_ONLY` | `true` opens Markets on Quick Rounds first (Browse stays available). |
| `VITE_TESTNET_QUICK_ROUNDS_START_BLOCK` | Optional: block the Quick Rounds contract was deployed in (history is read from there). Known for v2. |
| `VITE_TESTNET_QUICK_ROUNDS_ETH_ADDRESS`, `_GOLD_ADDRESS`, `_SOL_ADDRESS` | Testnet Quick Rounds for Ethereum (`0x053Fcfb3909CdA25eAAbeb3dA515e04a19e0F674`), Gold (`0x1237f24776AC16BA56B48AD69B7A874a1DE34Ba0`) and Solana (`0xB6ae6A1ABa92706Df58439a9f6F79a0FEe27630b`). Each set adds that asset to the Quick Rounds picker. |
| `VITE_TESTNET_QUICK_ROUNDS_ETH_START_BLOCK`, `_GOLD_START_BLOCK`, `_SOL_START_BLOCK` | Their deploy blocks: `4604563`, `4604567`, `4604570`. |
| `VITE_TESTNET_QUICK_ROUNDS_BNB_ADDRESS` (+ `_BNB_START_BLOCK`) | Testnet Quick Rounds for BNB, once deployed. Set adds BNB to the picker. |
| `VITE_MARKET_MANAGER_ADDRESS`, `VITE_QUICK_ROUNDS_ADDRESS` | Mainnet contracts. The market contract is **required** on mainnet. |
| `VITE_QUICK_ROUNDS_ETH_ADDRESS`, `_GOLD_ADDRESS`, `_SOL_ADDRESS`, `_BNB_ADDRESS` (+ `_START_BLOCK`) | Mainnet Quick Rounds for the other assets, once deployed. Mainnet has no built-in addresses: an asset without one does not show. |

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
- **Install bar** (`InstallPopup.tsx`): slides down from the top 5 seconds after opening, once per visit, in every
  browser; swipe up or × to dismiss; never shown once the app is installed. No install link in the footer.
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
- **Quick Rounds** (`QuickRoundsPanel.tsx`, `config/quickRoundsAssets.ts`): BTC / ETH / Gold / SOL / BNB picker, each asset
  in its own colour (Bitcoin orange, Ethereum blue, gold, Solana purple-to-green, BNB yellow). The Live tab opens with the
  picked coin's own live price chart (`QuickRoundsChart.tsx`, TradingView Lightweight Charts, loaded only on Quick Rounds),
  fed by `hooks/usePriceFeed.ts` straight from Coinbase (Binance if Coinbase can't be reached). Stake cards show the start,
  end and current prices with the move.
