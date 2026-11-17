import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider } from "@rainbow-me/rainbowkit";
import App from "./App";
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

const queryClient = new QueryClient();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Asset Oracle root element was not found.");
}

const root = createRoot(rootElement);

function renderApp() {
  root.render(
    <React.StrictMode>
      <WagmiProvider config={wagmiConfig as never}>
        <QueryClientProvider client={queryClient}>
          <RainbowKitProvider
            theme={rainbowKitTheme}
            appInfo={{
              appName: "Asset Oracle",
              learnMoreUrl: SITE_URL,
            }}
          >
            <App />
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
