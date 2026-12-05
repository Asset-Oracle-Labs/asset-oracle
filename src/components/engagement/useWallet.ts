import { useCallback } from "react";
import { useAccount, useSignMessage } from "wagmi";

/** The connected wallet and a signer for wallet sessions (Milestone 5 components). */
export function useWalletSigner() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const signMessage = useCallback((message: string) => signMessageAsync({ message }), [signMessageAsync]);
  return { address, signMessage };
}
