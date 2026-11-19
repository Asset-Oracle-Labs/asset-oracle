import { connectorsForWallets, darkTheme } from "@rainbow-me/rainbowkit";
import {
  binanceWallet,
  bitgetWallet,
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  okxWallet,
  rabbyWallet,
  rainbowWallet,
  trustWallet,
  zerionWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { assetChain } from "./config/assetChain";
import { ASSET_CHAIN_RPC_URL, SITE_URL } from "./config/env";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

const chains = [assetChain] as const;

/**
 * Only wallets that connect reliably from a phone browser over WalletConnect and send people back to the site
 * are offered. The generic "WalletConnect" option is left out on purpose: it lists hundreds of wallets, many of
 * which never return to the browser. Injected covers wallet in-app browsers and any other desktop extension.
 * Add a wallet here (or remove one) to change the list everywhere.
 */
const connectors = connectorsForWallets(
  [
    {
      groupName: "Recommended",
      wallets: [metaMaskWallet, trustWallet, okxWallet, bitgetWallet, binanceWallet, injectedWallet],
    },
    {
      groupName: "More",
      wallets: [coinbaseWallet, rainbowWallet, zerionWallet, rabbyWallet],
    },
  ],
  {
    appName: "Asset Oracle",
    projectId,
    appDescription: "Predict the real world. Settled on-chain.",
    appUrl: SITE_URL,
    appIcon: `${SITE_URL}/icon-512.png`,
    walletConnectParameters: {
      metadata: {
        name: "Asset Oracle",
        description: "Predict the real world. Settled on-chain.",
        url: SITE_URL,
        icons: [`${SITE_URL}/icon-512.png`],
        // Where wallets send people back after they approve a connection, a signature or a network switch.
        // Wallets that honour it return to the browser by themselves.
        redirect: { universal: SITE_URL },
      },
    },
  },
);

export const wagmiConfig = createConfig({
  chains,
  connectors,
  transports: {
    // The app reads every market's status (getMarket, participant count, validator votes) every 30 seconds.
    // Sent one by one that is hundreds of HTTP requests at once, and the public RPC starts refusing them,
    // which made market reads fail everywhere and wallet transactions fail before signing. Batching sends
    // them as a few JSON-RPC batch requests instead; failed requests are retried with backoff.
    [assetChain.id]: http(ASSET_CHAIN_RPC_URL, {
      batch: { batchSize: 100, wait: 50 },
      retryCount: 4,
      retryDelay: 400,
    }),
  },
  ssr: false,
});

const baseTheme = darkTheme({
  accentColor: "#12D9F5",
  accentColorForeground: "#071A24",
  borderRadius: "large",
  fontStack: "system",
  overlayBlur: "small",
});

/** The wallet popup in Asset Oracle's own colours (navy panels, cyan accents) instead of RainbowKit's grey. */
export const rainbowKitTheme = {
  ...baseTheme,
  colors: {
    ...baseTheme.colors,
    modalBackground: "#0B2A35",
    modalBorder: "rgba(18, 217, 245, 0.22)",
    modalText: "#F2FCFF",
    modalTextSecondary: "#8DA9B3",
    modalTextDim: "#5F7F89",
    modalBackdrop: "rgba(3, 12, 17, 0.72)",
    actionButtonSecondaryBackground: "rgba(18, 217, 245, 0.1)",
    actionButtonBorder: "rgba(18, 217, 245, 0.22)",
    menuItemBackground: "rgba(18, 217, 245, 0.08)",
    closeButtonBackground: "rgba(18, 217, 245, 0.1)",
    closeButton: "#8DA9B3",
    generalBorder: "rgba(18, 217, 245, 0.16)",
    generalBorderDim: "rgba(18, 217, 245, 0.08)",
    profileForeground: "#0B2A35",
    connectButtonBackground: "#0B2A35",
    selectedOptionBorder: "rgba(18, 217, 245, 0.45)",
  },
};
