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
import { getWalletConnectConnector, type Wallet } from "@rainbow-me/rainbowkit";
import { createConfig, createConnector, fallback, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { insideTelegram } from "./utils/telegramMiniApp";
import type { EIP1193Provider } from "viem";
import { NETWORK } from "./config/network";
import { assetChain } from "./config/assetChain";
import { ASSET_CHAIN_RPC_URL, SITE_URL } from "./config/env";

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

const chains = [assetChain] as const;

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

type WcParameters = Parameters<typeof getWalletConnectConnector>[0]["walletConnectParameters"];
type WalletFactory = (options: { projectId: string; walletConnectParameters?: WcParameters }) => Wallet;

/**
 * Inside the Telegram mini app a wallet can only be opened with an https link that Telegram hands to the phone
 * (see utils/telegramMiniApp). So each wallet there connects through WalletConnect and opens with its universal link.
 */
const WC_UNIVERSAL_LINKS: Record<string, (uri: string) => string> = {
  metaMask: (uri) => `https://metamask.app.link/wc?uri=${encodeURIComponent(uri)}`,
  trust: (uri) => `https://link.trustwallet.com/wc?uri=${encodeURIComponent(uri)}`,
  okx: (uri) => `https://www.okx.com/download?appendQuery=true&deeplink=${encodeURIComponent(`okx://main/wc?uri=${encodeURIComponent(uri)}`)}`,
  bitget: (uri) => `https://bkcode.vip/wc?uri=${encodeURIComponent(uri)}`,
  binance: (uri) => `https://app.binance.com/cedefi/wc?uri=${encodeURIComponent(uri)}`,
};

function telegramWallet(base: WalletFactory, linkOf: (uri: string) => string): WalletFactory {
  return ({ projectId: id, walletConnectParameters }) => {
    const wallet = base({ projectId: id, walletConnectParameters });
    return {
      id: wallet.id,
      name: wallet.name,
      rdns: wallet.rdns,
      iconUrl: wallet.iconUrl,
      iconBackground: wallet.iconBackground,
      iconAccent: wallet.iconAccent,
      downloadUrls: { android: wallet.downloadUrls?.android, ios: wallet.downloadUrls?.ios, mobile: wallet.downloadUrls?.mobile, qrCode: wallet.downloadUrls?.qrCode },
      mobile: { getUri: linkOf },
      qrCode: { getUri: (uri: string) => uri },
      createConnector: getWalletConnectConnector({ projectId: id, walletConnectParameters }),
    };
  };
}

/** Telegram mini app: wallets that open from Telegram, plus WalletConnect for every other wallet. */
const telegramWalletGroups = [{
  groupName: "Popular",
  wallets: [
    owlletWallet,
    telegramWallet(metaMaskWallet as WalletFactory, WC_UNIVERSAL_LINKS.metaMask),
    telegramWallet(trustWallet as WalletFactory, WC_UNIVERSAL_LINKS.trust),
    telegramWallet(okxWallet as WalletFactory, WC_UNIVERSAL_LINKS.okx),
    telegramWallet(bitgetWallet as WalletFactory, WC_UNIVERSAL_LINKS.bitget),
    telegramWallet(binanceWallet as WalletFactory, WC_UNIVERSAL_LINKS.binance),
    walletConnectWallet,
  ],
}];

/**
 * The wallet list. Installed wallets (extensions, or the wallet whose browser the site is open in) and the last
 * wallet used come first automatically; then Owllet leads the Popular group, followed by the most used wallets
 * (Bitget included); then many more, each with its own logo. WalletConnect at the end covers every other wallet.
 */
const connectors = connectorsForWallets(
  insideTelegram() ? telegramWalletGroups : [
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
        // Wallets that honour it return to the browser by themselves. Not inside Telegram: there it would open the
        // site in the phone's browser instead of going back to Telegram, where people return by themselves.
        ...(insideTelegram() ? {} : { redirect: { universal: SITE_URL } }),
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
