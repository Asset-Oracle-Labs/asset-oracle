import { createContext, useContext } from "react";

/** True while the connected wallet may only look (the Support admin wallet); see utils/viewOnlyWallet.ts. */
export const ViewOnlyWalletContext = createContext(false);

export function useViewOnlyWallet(): boolean {
  return useContext(ViewOnlyWalletContext);
}
