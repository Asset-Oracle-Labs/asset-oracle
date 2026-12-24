import React from "react";
import { createRoot } from "react-dom/client";
import { installTapRipple } from "./utils/tapRipple";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider } from "@rainbow-me/rainbowkit";
import App from "./App";
import { SettingsProvider } from "./settings/SettingsContext";
import { rainbowKitTheme, wagmiConfig } from "./walletConnect";
import { SITE_URL } from "./config/env";
import { NETWORK, ensureFeeTokenDecimals } from "./config/network";
import "@rainbow-me/rainbowkit/styles.css";
import "./style.css";
import "./walletPopup.css";
import "./proposalReview.css";
import "./marketCardLayout.css";
import "./adminLayout.css";
import "./brandButtons.css";
import "./polish.css";
import "./features.css";
import "./motion.css";
import "./compactCards.css";
import "./spacing.css";
import { installDepthEffects } from "./ui/depth";
import { installTabRowMarquee } from "./ui/tabRowMarquee";
import { isServerWaking } from "./markets/marketApi";
import { legacyMarketsRedirect, withQuery } from "./utils/legacyMarketsRoutes";
import { OPEN_IN_WALLET_EVENT } from "./components/ConnectWalletSheet";
import "./theme-light.css";
import { SETTINGS_KEY, applyTheme, parseSettings } from "./settings/settingsStore";
import { featureOn } from "./config/features";

// "Propose a market" moved from Markets to My Proposals (6 Dec 2026): old links still land in the right place.
if (/^\/markets\/propose\/?$/.test(window.location.pathname)) window.history.replaceState(window.history.state, "", "/my-proposals/propose");
// The Markets page was removed (22 Dec 2026): its old addresses move before anything is drawn, so Home and Discover
// read the new address (?sub=quick-rounds, /track-record) on their first draw.
{
  const moved = legacyMarketsRedirect(window.location.pathname);
  if (moved) window.history.replaceState(window.history.state, "", withQuery(moved, window.location.search));
}

// The saved theme (Light unless the visitor picked Dark) goes on the page before anything is drawn.
try { applyTheme(featureOn("settings") ? parseSettings(window.localStorage.getItem(SETTINGS_KEY)).theme : "light"); } catch { applyTheme("light"); }

/** Marks RainbowKit's "What is a Wallet?" Learn More link so walletPopup.css can hide that box on phones. */
const WALLET_INTRO_MARKER = "wallet-intro";

/** Shown under the wallet list: opens the "open Asset Oracle inside your wallet" sheet. */
function WalletTroubleLink() {
  return (
    <button
      type="button"
      className="cw-trouble"
      onClick={() => {
        // Close the wallet popup first (it closes on Escape), then open the sheet in its place.
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        window.setTimeout(() => window.dispatchEvent(new Event(OPEN_IN_WALLET_EVENT)), 120);
      }}
    >
      Wallet not connecting? Click here
    </button>
  );
}

// One shared cache for every page: data a page already loaded is shown at once when the user
// returns, and refreshed quietly in the background when it is older than its stale time.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 30 * 60_000,
      // A sleeping free server can take up to a minute to answer: keep trying for about that long
      // (1+2+4+8+8+8+8+8 seconds) instead of showing an error. Other errors are retried twice.
      retry: (failureCount, error) => failureCount < (isServerWaking(error) ? 8 : 2),
      retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 8_000),
      refetchOnWindowFocus: true,
    },
  },
});

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Asset Oracle root element was not found.");
}

installDepthEffects();
// The site is no longer offered as an installable app (owner's request, 22 Dec 2026): remove the service worker
// and its saved files from browsers that installed it earlier.
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .catch(() => undefined);
  if ("caches" in window) {
    void caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("asset-oracle-")).map((key) => caches.delete(key))))
      .catch(() => undefined);
  }
}
// Milestone 5: opened from the Telegram bot's menu button? Tell Telegram we are ready and use the full height.
installTapRipple();
// Tab rows too long for the screen move on their own, in a loop, so people see there are more tabs (owner, 24 Dec 2026).
installTabRowMarquee();
const root = createRoot(rootElement);

function renderApp() {
  // Lets the opening animation (index.html) finish once the first screen is on the page.
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.dispatchEvent(new Event("ao-app-ready"))));
  root.render(
    <React.StrictMode>
      <WagmiProvider config={wagmiConfig as never}>
        <QueryClientProvider client={queryClient}>
          <RainbowKitProvider
            theme={rainbowKitTheme}
            // No "What is a Wallet?" box (owner, 22 Dec 2026). Computers: the compact window is the wallet list alone
            // with "Wallet not connecting?" under it. Phones have no such setting, so walletPopup.css hides the box by
            // its Learn More link, which carries the #wallet-intro marker for that.
            modalSize="compact"
            appInfo={{
              appName: "Asset Oracle",
              learnMoreUrl: `${SITE_URL}#${WALLET_INTRO_MARKER}`,
              disclaimer: WalletTroubleLink,
            }}
          >
            <SettingsProvider>
              <App />
            </SettingsProvider>
          </RainbowKitProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </React.StrictMode>
  );
}

if (NETWORK.feeToken.decimals !== null) {
  // Testnet: decimals are pinned (6), render immediately as before.
  renderApp();
} else {
  // Mainnet: read USDT decimals on-chain before any amount is shown or parsed.
  ensureFeeTokenDecimals()
    .then(renderApp)
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : "Unknown error";
      root.render(
        <main style={{ padding: "2rem", fontFamily: "system-ui", color: "#fff" }}>
          <h1>Asset Oracle is temporarily unavailable</h1>
          <p>Could not verify {NETWORK.feeToken.symbol} on {NETWORK.label}. Please refresh in a moment.</p>
          <small>{detail}</small>
        </main>
      );
    });
}
