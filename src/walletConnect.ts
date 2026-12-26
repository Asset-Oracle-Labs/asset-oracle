import owlletLogo from "./assets/owllet.png";
import { connectorsForWallets, darkTheme } from "@rainbow-me/rainbowkit";
import {
  argentWallet,
  backpackWallet,
  bifrostWallet,
  binanceWallet,
  bitgetWallet,
  bitskiWallet,
  bitverseWallet,
  bloomWallet,
  braveWallet,
  bybitWallet,
  clvWallet,
  coin98Wallet,
  coinbaseWallet,
  compassWallet,
  coreWallet,
  dawnWallet,
  desigWallet,
  enkryptWallet,
  foxWallet,
  frameWallet,
  frontierWallet,
  gateWallet,
  imTokenWallet,
  injectedWallet,
  krakenWallet,
  kresusWallet,
  ledgerWallet,
  magicEdenWallet,
  metaMaskWallet,
  mewWallet,
  oktoWallet,
  okxWallet,
  omniWallet,
  oneInchWallet,
  oneKeyWallet,
  phantomWallet,
  rabbyWallet,
  rainbowWallet,
  roninWallet,
  safeWallet,
  safepalWallet,
  subWallet,
  tahoWallet,
  talismanWallet,
  tokenaryWallet,
  tokenPocketWallet,
  trustWallet,
  uniswapWallet,
  walletConnectWallet,
  xdefiWallet,
  xPortalWallet,
  zealWallet,
  zerionWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { getWalletConnectConnector, type Wallet, type WalletList } from "@rainbow-me/rainbowkit";
import { createConfig, createConnector, fallback, http } from "wagmi";
import { injected } from "wagmi/connectors";
import type { EIP1193Provider } from "viem";
import { NETWORK } from "./config/network";
import { assetChain } from "./config/assetChain";
import { bnbSmartChain, baseMainnet } from "./config/mainnetChains";
import { ASSET_CHAIN_RPC_URL, SITE_URL } from "./config/env";
import { detectInAppWallet, type InAppWalletId } from "./utils/inAppWallet";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

// Keep Enugu testnet and custom-chain builds isolated. The Asset Chain mainnet
// wallet client recognises the three supported EVM mainnets.
// RainbowKit's network list (the button beside the wallet on mainnet) draws each chain's iconUrl.
const assetChainWithIcon = { ...assetChain, iconUrl: "/logos/assetchain-large-mark.webp", iconBackground: "#071A24" };
const chains = NETWORK.isTestnet || NETWORK.customChain
  ? [assetChain] as const
  : [assetChainWithIcon, { ...bnbSmartChain, iconUrl: "/logos/bnbchain.webp" }, { ...baseMainnet, iconUrl: "/partners/base-square-blue.svg" }] as const;

/** Play Store page of Owllet. */
export const OWLLET_PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.fomowl.owllet";

type InjectedProvider = EIP1193Provider & Record<string, unknown>;

/** Owllet's provider, announced through EIP-6963 when the site is open inside Owllet's Discover browser. */
let announcedOwllet: InjectedProvider | undefined;
const looksLikeOwllet = (text: string) => /owllet|fomowl/i.test(text);
if (typeof window !== "undefined") {
  window.addEventListener("eip6963:announceProvider", (event) => {
    const detail = (event as CustomEvent<{ info?: { name?: string; rdns?: string }; provider?: InjectedProvider }>).detail;
    if (detail?.provider && looksLikeOwllet(`${detail.info?.name ?? ""} ${detail.info?.rdns ?? ""}`)) announcedOwllet = detail.provider;
  });
  // Owllet injects its provider before page scripts run, so it answers this request straight away.
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

/**
 * The provider of Owllet's in-app browser, or undefined outside it. Owllet is recognised only when it says so: its
 * EIP-6963 announcement, an Owllet flag, or its name in the browser's user agent. An unknown wallet is never
 * labelled Owllet (it still connects through "Installed wallet").
 */
function owlletInjectedProvider(): InjectedProvider | undefined {
  if (typeof window === "undefined") return undefined;
  if (announcedOwllet) return announcedOwllet;
  const ethereum = (window as Window & { ethereum?: InjectedProvider }).ethereum;
  if (!ethereum) return undefined;
  if (ethereum.isOwllet || ethereum.isOwlletWallet || looksLikeOwllet(navigator.userAgent)) return ethereum;
  return undefined;
}

/**
 * Owllet (Android).
 * - Inside Owllet's Discover browser it is shown as Installed, at the top, and connects directly to Owllet's own
 *   injected provider: one tap, no links, no switching apps.
 * - In Chrome on a phone, choosing it sends the WalletConnect pairing to Owllet through its App Link, which opens the
 *   app when installed and offers the Play Store when not.
 */
const owlletWallet = ({ projectId: id, walletConnectParameters }: { projectId: string; walletConnectParameters?: Parameters<typeof getWalletConnectConnector>[0]["walletConnectParameters"] }): Wallet => {
  const insideOwllet = Boolean(owlletInjectedProvider());
  return {
    id: "owllet",
    name: "Owllet",
    iconUrl: owlletLogo,
    iconBackground: "#000000",
    // Only "true" inside Owllet. Outside it stays unset (like MetaMask and the others), never false, so the
    // wallet list always shows Owllet and connects it through WalletConnect.
    installed: insideOwllet ? true : undefined,
    downloadUrls: { android: OWLLET_PLAY_STORE_URL, mobile: OWLLET_PLAY_STORE_URL },
    ...(insideOwllet ? {} : {
      mobile: { getUri: (uri: string) => `https://owlletapp.com/wc?uri=${encodeURIComponent(uri)}` },
      qrCode: { getUri: (uri: string) => uri },
    }),
    createConnector: insideOwllet
      ? (walletDetails) => createConnector((config) => ({
          ...injected({ target: () => ({ id: "owllet", name: "Owllet", provider: owlletInjectedProvider() as EIP1193Provider }) })(config),
          ...walletDetails,
        }))
      : getWalletConnectConnector({ projectId: id, walletConnectParameters }),
  };
};

/** The wallet factory for each wallet whose own browser can be detected (src/utils/inAppWallet.ts). */
const IN_APP_WALLETS: Record<InAppWalletId, WalletList[number]["wallets"][number]> = {
  owllet: owlletWallet, trust: trustWallet, okx: okxWallet, bitget: bitgetWallet, coinbase: coinbaseWallet,
  tokenpocket: tokenPocketWallet, imtoken: imTokenWallet, binance: binanceWallet, safepal: safepalWallet, metamask: metaMaskWallet,
};

/**
 * Inside a wallet's own browser on a phone (Trust Wallet, OKX, Bitget, MetaMask…), only that wallet is offered, as
 * Owllet already was: one tap connects. WalletConnect stays under it for anyone who wants another wallet.
 */
const inAppWallet: InAppWalletId | null = typeof window === "undefined" ? null : detectInAppWallet(
  (window as Window & { ethereum?: Record<string, unknown> }).ethereum,
  window as unknown as Record<string, unknown>,
  navigator.userAgent,
  Boolean(owlletInjectedProvider()),
);

/**
 * The wallet list. Installed wallets (extensions, or the wallet whose browser the site is open in) and the last
 * wallet used come first automatically; then Owllet leads the Popular group, followed by the most used wallets
 * (Bitget included); then many more, each with its own logo. WalletConnect at the end covers every other wallet.
 */
const connectors = connectorsForWallets(
  inAppWallet ? [
    { groupName: "Your wallet", wallets: [IN_APP_WALLETS[inAppWallet]] },
    { groupName: "Another wallet", wallets: [walletConnectWallet] },
  ] : [
    {
      groupName: "Popular",
      wallets: [owlletWallet, metaMaskWallet, trustWallet, okxWallet, bitgetWallet, binanceWallet, coinbaseWallet, rabbyWallet, injectedWallet],
    },
    // Testnet: only wallets that sign Asset Chain testnet transactions; any other wallet still connects through
    // WalletConnect. Mainnet keeps the full list.
    ...(NETWORK.isTestnet ? [{ groupName: "Other wallets", wallets: [walletConnectWallet] }] : [{
      groupName: "More wallets",
      wallets: [
        safepalWallet, tokenPocketWallet, bybitWallet, rainbowWallet, zerionWallet, phantomWallet, uniswapWallet, oneKeyWallet,
        ledgerWallet, krakenWallet, gateWallet, imTokenWallet, coin98Wallet, coreWallet, argentWallet, backpackWallet,
        braveWallet, safeWallet, omniWallet, oneInchWallet, roninWallet, foxWallet, frontierWallet, magicEdenWallet,
        tahoWallet, talismanWallet, xdefiWallet, enkryptWallet, mewWallet, bitskiWallet, bitverseWallet, bloomWallet,
        compassWallet, zealWallet, xPortalWallet, oktoWallet, kresusWallet, bifrostWallet, clvWallet, dawnWallet,
        desigWallet, frameWallet, subWallet, tokenaryWallet,
        walletConnectWallet,
      ],
    }]),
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
  transports: NETWORK.isTestnet || NETWORK.customChain
    ? {
        // Preserve existing Enugu testnet and custom-chain RPC behavior.
        [assetChain.id]: NETWORK.isTestnet
          ? fallback([
              http(ASSET_CHAIN_RPC_URL, { batch: { batchSize: 50, wait: 50 }, retryCount: 2, retryDelay: 400 }),
              http(ASSET_CHAIN_RPC_URL, { retryCount: 3, retryDelay: 400 }),
            ])
          : http(ASSET_CHAIN_RPC_URL, { retryCount: 4, retryDelay: 400 }),
      }
    : {
        // Independent mainnet RPC transports; app contract activation is handled separately.
        [assetChain.id]: http(ASSET_CHAIN_RPC_URL, { retryCount: 4, retryDelay: 400 }),
        [bnbSmartChain.id]: http("https://bsc-dataseed.binance.org", { retryCount: 4, retryDelay: 400 }),
        [baseMainnet.id]: http("https://mainnet.base.org", { retryCount: 4, retryDelay: 400 }),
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
