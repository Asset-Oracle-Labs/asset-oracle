import { friendlyError } from "../utils/friendlyError";
import { revokeWalletSession } from "../markets/marketApi";
import { useAccountModal, useConnectModal } from "@rainbow-me/rainbowkit";
import { useAccount, useDisconnect } from "wagmi";
import { useEffect, useRef, useState } from "react";
import type { Chain } from "viem";
import { assetChain } from "../config/assetChain";
import { SWITCHABLE_CHAINS, switchableChainById } from "../config/switchableChains";
import { setWalletChainId } from "../config/walletChainStore";
import {
  chainIdNumber,
  displayChainId,
  isConfiguredChain,
  normalizeChainId,
} from "../utils/chain";

// Wallet providers can leave switch requests pending forever on mobile.
// Bound the wait so the UI always returns control to the user.
async function withSwitchTimeout<T>(promise: Promise<T>, timeoutMs = 30000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Network switch request timed out")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export type WalletConnection = {
  address: string;
  chainId: string | null;
};

type Eip1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

/** "Asset Chain", "Asset Chain or BNB Smart Chain", "Asset Chain, BNB Smart Chain or Base". */
function chainNamesList(chains: readonly Chain[]): string {
  const names = chains.map((chain) => chain.name);
  if (names.length <= 1) return names[0] ?? assetChain.name;
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

const NETWORKS_TO_SWITCH_TO = chainNamesList(SWITCHABLE_CHAINS);

async function requestChainSwitch(
  connector: { getProvider: () => Promise<unknown> } | undefined,
  target: Chain,
): Promise<void> {
  if (!connector) throw new Error("No active wallet connector");
  const provider = await connector.getProvider() as Eip1193Provider;
  const chainId = `0x${target.id.toString(16)}`;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: number }).code
        : undefined;
    if (code !== 4902) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId,
        chainName: target.name,
        nativeCurrency: target.nativeCurrency,
        rpcUrls: [...target.rpcUrls.default.http],
        blockExplorerUrls: target.blockExplorers ? [target.blockExplorers.default.url] : undefined,
      }],
    });
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
  }
}

export function useWalletStatus() {
  const { openConnectModal } = useConnectModal();
  const { openAccountModal } = useAccountModal();
  const { address, chainId, isConnected, connector, status: accountStatus } = useAccount();
  // True while a wallet that was connected before is being reconnected after a refresh.
  const walletReconnecting = accountStatus === "reconnecting" || accountStatus === "connecting";
  const { disconnectAsync } = useDisconnect();

  const [walletBusy, setWalletBusy] = useState(false);
  const [walletMessage, setWalletMessage] = useState("");
  const [unknownChainTimedOut, setUnknownChainTimedOut] =
    useState(false);

  const userInitiatedDisconnectRef = useRef(false);
  const networkSwitchTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  /** The chain a switch request asked for, until the wallet reports it. */
  const switchTargetRef = useRef<number | null>(null);

  const wallet: WalletConnection | null =
    isConnected && address
      ? {
          address,
          chainId:
            chainId === undefined
              ? null
              : normalizeChainId(chainId),
        }
      : null;

  const hasUnknownChain = Boolean(wallet && wallet.chainId === null);

  useEffect(() => {
    setUnknownChainTimedOut(false);

    if (!hasUnknownChain) return;

    const timer = setTimeout(() => {
      setUnknownChainTimedOut(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, [address, chainId, hasUnknownChain]);

  const networkState:
    | "disconnected"
    | "detecting"
    | "correct"
    | "wrong" = !wallet
    ? "disconnected"
    : wallet.chainId === null
      ? unknownChainTimedOut
        ? "wrong"
        : "detecting"
      : isConfiguredChain(wallet.chainId)
        ? "correct"
        : "wrong";

  useEffect(() => {
    if (
      networkState === "correct" ||
      networkState === "disconnected"
    ) {
      if (networkSwitchTimerRef.current !== null) {
        clearTimeout(networkSwitchTimerRef.current);
        networkSwitchTimerRef.current = null;
      }
    }
  }, [networkState]);

  useEffect(() => {
    return () => {
      if (networkSwitchTimerRef.current !== null) {
        clearTimeout(networkSwitchTimerRef.current);
        networkSwitchTimerRef.current = null;
      }
    };
  }, []);

  // Never trigger a network-switch request automatically after a mobile
  // wallet deep-link return. The user initiates switching with the visible control.

  // RainbowKit's account modal can disconnect the provider without calling
  // handleDisconnectWallet. Revoke the tab's server session when that happens.
  const lastConnectedAddressRef = useRef<string | null>(null);

  useEffect(() => {
    if (isConnected && address) {
      lastConnectedAddressRef.current = address;
      return;
    }

    const previousAddress = lastConnectedAddressRef.current;
    if (!previousAddress) return;
    lastConnectedAddressRef.current = null;

    // The app's own disconnect handler already revoked before disconnecting. A connection the wallet dropped by
    // itself (mobile wallets do this when switching apps or reconnecting) keeps the sign-in, so reconnecting the same
    // wallet needs no new signature (owner's report, 7 Dec 2026: testers signed all the time). Another wallet
    // connecting still clears it (App.tsx, revokeStoredWalletSessionForAccountChange).
    void previousAddress;
  }, [address, isConnected]);

  useEffect(() => {
    if (!wallet) {
      if (userInitiatedDisconnectRef.current) {
        userInitiatedDisconnectRef.current = false;
        return;
      }

      setWalletMessage("");
      return;
    }

    // A wallet on the right network needs no banner; only a wrong network is worth a line above the page.
    if (networkState === "detecting" || networkState === "correct") {
      setWalletMessage("");
    } else if (wallet.chainId !== null) {
      setWalletMessage(
        `Wallet connected on chain ID ${displayChainId(
          wallet.chainId,
        )}. Switch to ${NETWORKS_TO_SWITCH_TO} to continue.`,
      );
    }
    // Keep wallet status messages synchronized with account/network changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, chainId, isConnected, networkState]);

  async function handleConnect() {
    userInitiatedDisconnectRef.current = false;
    setWalletMessage("");
    if (!openConnectModal) {
      setWalletMessage("Wallet connection is unavailable. Please reload the page and try again.");
      return;
    }
    openConnectModal();
  }

  async function handleOpenAccount() {
    if (!openAccountModal) {
      setWalletMessage("Wallet account controls are unavailable. Please reload the page and try again.");
      return;
    }
    openAccountModal();
  }

  /**
   * Asks the wallet to switch network. On mainnet the target is the chain the person picked (Asset Chain, BNB Smart
   * Chain or Base); without one it is Asset Chain. Resolves true when the wallet accepted the request.
   */
  async function handleSwitchNetwork(targetChainId?: number): Promise<boolean> {
    const target = switchableChainById(targetChainId) ?? assetChain;
    if (!wallet || networkState === "detecting") {
      setWalletMessage("Detecting network...");
      return false;
    }

    if (networkSwitchTimerRef.current !== null) {
      clearTimeout(networkSwitchTimerRef.current);
      networkSwitchTimerRef.current = null;
    }

    setWalletBusy(true);
    setWalletMessage(
      "Open your wallet app and approve the network switch.",
    );

    try {
      switchTargetRef.current = target.id;
      await withSwitchTimeout(requestChainSwitch(connector, target));
      // The wallet already reported the new chain while the request was answered (the effect below cleared the
      // target), or it was already on that chain: nothing to wait for.
      if (switchTargetRef.current === null || chainIdNumber(wallet.chainId) === target.id) {
        switchTargetRef.current = null;
        return true;
      }

      networkSwitchTimerRef.current = setTimeout(() => {
        networkSwitchTimerRef.current = null;
        setWalletMessage(
          `No wallet approval prompt was received. Reopen your wallet and switch to ${target.name} (Chain ID: ${target.id}), then return here and reconnect. You can also tap Switch network to retry.`,
        );
      }, 45000);
      return true;
    } catch (error) {
      switchTargetRef.current = null;
      const errorMessage =
        error instanceof Error ? error.message : "";

      if (/user rejected|user denied|user cancelled/i.test(errorMessage)) {
        setWalletMessage(
          `Network switch was cancelled. Try again, or switch to ${target.name} in your wallet.`,
        );
      } else {
        setWalletMessage(
          `The wallet did not switch networks. Open your wallet app, check for a pending request, or add ${target.name} manually (Chain ID: ${target.id}).`,
        );
      }
      return false;
    } finally {
      setWalletBusy(false);
    }
  }

  async function handleDisconnectWallet() {
    setWalletBusy(true);
    setWalletMessage("");

    if (networkSwitchTimerRef.current !== null) {
      clearTimeout(networkSwitchTimerRef.current);
      networkSwitchTimerRef.current = null;
    }

    try {
      userInitiatedDisconnectRef.current = true;
      let revocationFailed = false;
      if (address) {
        // Never let a slow server stop the disconnect: give the revocation 4 seconds.
        try {
          await Promise.race([revokeWalletSession(address), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000))]);
        } catch { revocationFailed = true; }
      }
      await Promise.race([disconnectAsync(), new Promise((_, reject) => setTimeout(() => reject(new Error("Wallet did not respond to disconnect.")), 5000))]);
      setWalletMessage(
        revocationFailed
          ? "Wallet disconnected locally, but server session revocation failed. Reconnect and disconnect again to retry."
          : "Wallet disconnected from Asset Oracle.",
      );
    } catch (error) {
      // Some wallets (often stuck on another network) never answer a disconnect. Forget the connection on this
      // site anyway, so the person is never trapped, and reload to start clean.
      try {
        for (const key of Object.keys(window.localStorage)) {
          if (key.startsWith("wagmi") || key.startsWith("rk-") || key.startsWith("wc@2")) window.localStorage.removeItem(key);
        }
        window.location.reload();
        return;
      } catch {
        userInitiatedDisconnectRef.current = false;
        setWalletMessage(friendlyError(error, "Unable to disconnect wallet. Disconnect this site from inside your wallet, then reload."));
      }
    } finally {
      setWalletBusy(false);
    }
  }

  // Sign-in requests (outside React) name the wallet's chain.
  const walletChainNumber = chainIdNumber(wallet?.chainId);
  useEffect(() => { setWalletChainId(walletChainNumber); }, [walletChainNumber]);

  // On mainnet a switch between Asset Chain, BNB and Base keeps the network "correct", so the clean-up above never
  // runs for it: stop the "no approval prompt" timer as soon as the wallet reaches the chain it was asked for.
  useEffect(() => {
    if (switchTargetRef.current === null || walletChainNumber !== switchTargetRef.current) return;
    switchTargetRef.current = null;
    if (networkSwitchTimerRef.current !== null) {
      clearTimeout(networkSwitchTimerRef.current);
      networkSwitchTimerRef.current = null;
    }
  }, [walletChainNumber]);

  return {
    walletReconnecting,
    address,
    wallet,
    networkState,
    walletBusy,
    walletMessage,
    setWalletMessage,
    handleConnect,
    handleOpenAccount,
    handleSwitchNetwork,
    handleDisconnectWallet,
  };
}
