# Asset Oracle

Frontend for **Asset Oracle**, a prediction-market and real-world-data oracle on Asset Chain. Users browse markets, connect a wallet, stake test USDC on YES/NO outcomes, propose new markets, and track their portfolio and referrals. Admin and validator dashboards handle market approval, evidence review and publication.

> **Testnet only.** The app currently runs on the Asset Chain **Enugu testnet** (chain ID `42421`). Test tokens have no real-world value.

- Live app: https://asset-oracle-bzmn.onrender.com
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
| `VITE_REOWN_PROJECT_ID` | Public Reown Cloud project ID used for WalletConnect. |
| `VITE_API_URL` | Backend API base URL. Defaults to the hosted testnet backend if unset. |
| `VITE_ADMIN_WALLET_ADDRESSES` | Comma-separated public admin wallet addresses (UI gating only; the backend enforces real permissions). |

The active market-manager contract address is pinned in `src/contracts/assetOracle.ts`.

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
  markets/      Market API client, types and validation
  data/         Market data-source helpers and price feeds
  contracts/    Contract addresses and ABIs
  config/       Environment and chain configuration
  hooks/, utils/
docs/           Testnet guides and market proposal notes
```

## Deployment

The site deploys to Render as a static site using `render.yaml` (build with `npm run build`, publish `dist/`, all routes rewritten to `index.html`).

## Security

See [SECURITY.md](SECURITY.md). Never commit `.env` files, private keys or recovery phrases.
