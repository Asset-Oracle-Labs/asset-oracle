import { connectorsForWallets, darkTheme } from "@rainbow-me/rainbowkit";
import {
  binanceWallet,
  bitgetWallet,
  bybitWallet,
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  okxWallet,
  oneKeyWallet,
  phantomWallet,
  rabbyWallet,
  rainbowWallet,
  safepalWallet,
  tokenPocketWallet,
  trustWallet,
  uniswapWallet,
  walletConnectWallet,
  zerionWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { getWalletConnectConnector, type Wallet } from "@rainbow-me/rainbowkit";
import { createConfig, fallback, http } from "wagmi";
import { NETWORK } from "./config/network";
import { assetChain } from "./config/assetChain";
import { ASSET_CHAIN_RPC_URL, SITE_URL } from "./config/env";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

const chains = [assetChain] as const;

/** Play Store page of Owllet. */
export const OWLLET_PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.fomowl.owllet";

/**
 * Owllet (Android). On a phone, choosing it sends the WalletConnect pairing to Owllet through its App Link, which
 * opens the app when installed and offers the Play Store when not. Inside Owllet's Discover browser, Owllet injects
 * its own provider, so the site sees it as the installed wallet without any link.
 */
const owlletWallet = ({ projectId: id, walletConnectParameters }: { projectId: string; walletConnectParameters?: Parameters<typeof getWalletConnectConnector>[0]["walletConnectParameters"] }): Wallet => ({
  id: "owllet",
  name: "Owllet",
  iconUrl: "/logos/owllet.png",
  iconBackground: "#FFFFFF",
  downloadUrls: { android: OWLLET_PLAY_STORE_URL, mobile: OWLLET_PLAY_STORE_URL },
  mobile: { getUri: (uri: string) => `https://owlletapp.com/wc?uri=${encodeURIComponent(uri)}` },
  qrCode: { getUri: (uri: string) => uri },
  createConnector: getWalletConnectConnector({ projectId: id, walletConnectParameters }),
});

/**
 * The wallet list. Installed wallets (extensions, or the wallet whose browser the site is open in) and the last
 * wallet used come first automatically; then the most used wallets; then many more, each with its own logo.
 * WalletConnect at the end covers every other wallet.
 */
const connectors = connectorsForWallets(
  [
    {
      groupName: "Popular",
      wallets: [metaMaskWallet, trustWallet, okxWallet, owlletWallet, bitgetWallet, binanceWallet, coinbaseWallet, rabbyWallet, injectedWallet],
    },
    {
      groupName: "More wallets",
      // Kept to the wallets people here use most: every wallet adds a logo the phone downloads when the popup opens.
      wallets: [safepalWallet, tokenPocketWallet, bybitWallet, rainbowWallet, zerionWallet, phantomWallet, uniswapWallet, oneKeyWallet, walletConnectWallet],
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
    // The app reads every market's status every 30 seconds. On testnet (about 200 markets) sending each read on
    // its own made the public RPC refuse them, so testnet reads go out in batches, with a plain fallback.
    // Mainnet's RPC has not been checked for batch support, so mainnet reads are never batched: slower at worst,
    // never broken. Failed requests are retried with backoff either way.
    [assetChain.id]: NETWORK.isTestnet
      ? fallback([
          http(ASSET_CHAIN_RPC_URL, { batch: { batchSize: 50, wait: 50 }, retryCount: 2, retryDelay: 400 }),
          http(ASSET_CHAIN_RPC_URL, { retryCount: 3, retryDelay: 400 }),
        ])
      : http(ASSET_CHAIN_RPC_URL, { retryCount: 4, retryDelay: 400 }),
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
