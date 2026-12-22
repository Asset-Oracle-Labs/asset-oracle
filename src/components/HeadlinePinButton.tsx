import { useState } from "react";
import { Pin, PinOff } from "lucide-react";
import { useAccount, useSignMessage } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { usePublicWalletRole } from "../data/queries";
import { setHeadlineMarket } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";

/**
 * The owner's control on a market page: pin it as a headline market (shown in Discover's Headline markets row) or remove it.
 * At most five headlines; pinning a sixth removes the oldest. Shown only to the owner wallet, only while open.
 */
export default function HeadlinePinButton({ proposalId, headlineAt, marketClosed }: { proposalId: string; headlineAt?: string | null; marketClosed: boolean }) {
  const { address } = useAccount();
  const role = usePublicWalletRole(address, Boolean(address));
  const { signMessageAsync } = useSignMessage();
  const queryClient = useQueryClient();
  const [pinned, setPinned] = useState(Boolean(headlineAt));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!address || !role.data?.isOwner || (marketClosed && !pinned)) return null;

  async function toggle() {
    if (!address) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await setHeadlineMarket(proposalId, !pinned, address, (message) => signMessageAsync({ message }));
      setPinned(!pinned);
      setMessage(result.message);
      void queryClient.invalidateQueries();
    } catch (error) {
      setMessage(friendlyError(error, "The headline could not be changed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="headline-pin">
      <button className="secondary-button" type="button" disabled={busy} onClick={() => void toggle()}>
        {pinned ? <><PinOff size={16} aria-hidden="true" /> Remove from headlines</> : <><Pin size={16} aria-hidden="true" /> Pin as headline</>}
      </button>
      {message && <p className="wallet-message" role="status">{message}</p>}
    </div>
  );
}
