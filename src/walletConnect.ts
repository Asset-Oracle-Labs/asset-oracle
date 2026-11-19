import { connectorsForWallets, darkTheme } from "@rainbow-me/rainbowkit";
import {
  argentWallet,
  binanceWallet,
  bitgetWallet,
  braveWallet,
  bybitWallet,
  coin98Wallet,
  coinbaseWallet,
  coreWallet,
  enkryptWallet,
  foxWallet,
  frontierWallet,
  gateWallet,
  imTokenWallet,
  injectedWallet,
  krakenWallet,
  ledgerWallet,
  metaMaskWallet,
  mewWallet,
  okxWallet,
  oneKeyWallet,
  phantomWallet,
  rabbyWallet,
  rainbowWallet,
  safepalWallet,
  subWallet,
  talismanWallet,
  tokenPocketWallet,
  trustWallet,
  uniswapWallet,
  walletConnectWallet,
  zerionWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { getWalletConnectConnector, type Wallet } from "@rainbow-me/rainbowkit";
import { createConfig, http } from "wagmi";
import { assetChain } from "./config/assetChain";
import { ASSET_CHAIN_RPC_URL, SITE_URL } from "./config/env";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

const chains = [assetChain] as const;

/** Play Store page of Owllet. */
export const OWLLET_PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.fomowl.owllet";

/**
 * Owllet, shown in the wallet list while its team prepares its WalletConnect details. Until then, tapping it on a
 * phone hands the connection to the phone itself (a plain "wc:" link), which offers the installed wallets that can
 * take it; on a computer it shows the QR code. Replace getUri with Owllet's own deep link, and iconUrl with its
 * logo, once they arrive.
 */
const owlletWallet = ({ projectId: id }: { projectId: string }): Wallet => ({
  id: "owllet",
  name: "Owllet",
  iconUrl: "/logos/owllet-placeholder.svg",
  iconBackground: "#B3261E",
  downloadUrls: { android: OWLLET_PLAY_STORE_URL, mobile: OWLLET_PLAY_STORE_URL },
  mobile: { getUri: (uri: string) => uri },
  qrCode: { getUri: (uri: string) => uri },
  createConnector: getWalletConnectConnector({ projectId: id }),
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
      wallets: [
        safepalWallet, tokenPocketWallet, bybitWallet, rainbowWallet, zerionWallet, phantomWallet, uniswapWallet,
        oneKeyWallet, imTokenWallet, coin98Wallet, gateWallet, krakenWallet, braveWallet, ledgerWallet, argentWallet,
        frontierWallet, mewWallet, foxWallet, coreWallet, subWallet, talismanWallet, enkryptWallet, walletConnectWallet,
      ],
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
