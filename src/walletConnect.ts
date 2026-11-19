import { connectorsForWallets, darkTheme } from "@rainbow-me/rainbowkit";
import {
  binanceWallet,
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  okxWallet,
  rabbyWallet,
  rainbowWallet,
  safepalWallet,
  trustWallet,
  walletConnectWallet,
  zerionWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { assetChain } from "./config/assetChain";
import { ASSET_CHAIN_RPC_URL } from "./config/env";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

const chains = [assetChain] as const;

const connectors = connectorsForWallets(
  [
    {
      groupName: "Recommended",
      wallets: [metaMaskWallet, walletConnectWallet, rainbowWallet, injectedWallet],
    },
    {
      groupName: "More",
      wallets: [
        rabbyWallet,
        okxWallet,
        trustWallet,
        zerionWallet,
        safepalWallet,
        binanceWallet,
        coinbaseWallet,
      ],
    },
  ],
  { appName: "Asset Oracle", projectId },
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

export const rainbowKitTheme = darkTheme({
  accentColor: "#12D9F5",
  accentColorForeground: "#071A24",
  borderRadius: "large",
  fontStack: "system",
  overlayBlur: "small",
});
