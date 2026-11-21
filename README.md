# Asset Oracle

Frontend for **Asset Oracle**, a prediction-market and real-world-data oracle on Asset Chain. Users browse markets, connect a wallet, stake test USDC on YES/NO outcomes, propose new markets, and track their portfolio and referrals. Admin and validator dashboards handle market approval, evidence review and publication.

> **Testnet only.** The app currently runs on the Asset Chain **Enugu testnet** (chain ID `42421`). Test tokens have no real-world value.

- Live app: https://testnet.assetoracleapp.xyz
- Documentation: https://docs.assetoracleapp.xyz (source in [`docs/`](docs/), synced to GitBook)
- Backend API: [assetoracle/asset-oracle-backend](https://github.com/assetoracle/asset-oracle-backend)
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

| Variable | Purpose |
| --- | --- |
| `VITE_NETWORK` | `testnet` (default) or `mainnet`. Picks chain, token, explorer, contract and copy. See [Networks](#networks). |
| `VITE_REOWN_PROJECT_ID` | Public Reown Cloud project ID used for WalletConnect. |
| `VITE_API_URL` | Backend API base URL. Testnet defaults to the hosted testnet backend; **required** on mainnet. |
| `VITE_MARKET_MANAGER_ADDRESS` | Mainnet only, **required**: the mainnet `AssetOracleMarketManager`. |
| `VITE_ADMIN_WALLET_ADDRESSES` | Comma-separated public admin wallet addresses (UI gating only; the backend enforces real permissions). |

All network values live in `src/config/network.ts`. The testnet market-manager address is pinned there.

### Networks

The same code builds two separate sites:

| | `VITE_NETWORK=testnet` (default) | `VITE_NETWORK=mainnet` |
| --- | --- | --- |
| Chain | Asset Chain Enugu testnet, 42421 | Asset Chain mainnet, 42420 |
| Token | USDC `0xc337…11a2` (6 decimals) | USDT `0x26E4…Ea24` (decimals read on-chain before the app renders) |
| Proposal fee | 10 USDC | 10 USDT |
| Manager | pinned `0x1Cdc…9D3` (V3) | `VITE_MARKET_MANAGER_ADDRESS` |
| API | `VITE_API_URL` or the hosted testnet backend | `VITE_API_URL` (no fallback) |
| Site | testnet.assetoracleapp.xyz | assetoracleapp.xyz |

`npm run build` refuses to build for mainnet if `VITE_API_URL` or `VITE_MARKET_MANAGER_ADDRESS` is missing, so a mainnet site can never quietly talk to the testnet backend.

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

The site deploys to Render as a static site using `render.yaml` (build with `npm run build`, publish `dist/`, all routes rewritten to `index.html`).

## Security

See [SECURITY.md](SECURITY.md). Never commit `.env` files, private keys or recovery phrases.
