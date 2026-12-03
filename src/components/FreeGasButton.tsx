import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { parseEther, type Address } from "viem";
import { useBalance, useSignMessage } from "wagmi";
import { API_BASE_URL } from "../config/env";
import { featureOn } from "../config/features";
import { ensureWalletSession } from "../markets/marketApi";
import { t } from "../i18n/t";
import "./FirstPredictionGuide.css";

/** Below this much RWA a wallet is treated as "no gas" (matches the backend's GAS_SPONSOR_NEEDS_BELOW_RWA default). */
export const LOW_GAS_WEI = parseEther("0.005");

/** Pure: whether to offer free gas. */
export function shouldOfferGas(rwaWei: bigint | undefined, serverOn: boolean | undefined): boolean {
  return serverOn === true && rwaWei !== undefined && rwaWei < LOW_GAS_WEI;
}

/**
 * Gas for new users (Milestone 2): a wallet with USDT but no RWA asks once for a small amount of RWA.
 * The server checks everything again (one per wallet, has USDT, daily cap). Switch: "freeGas".
 */
export default function FreeGasButton({ address }: { address: Address }) {
  const enabled = featureOn("freeGas");
  const native = useBalance({ address, query: { enabled } });
  const { signMessageAsync } = useSignMessage();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ["gas-status"],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const response = await fetch(`${API_BASE_URL}/api/gas/status`);
      const data = await response.json().catch(() => null) as { enabled?: boolean } | null;
      return data?.enabled === true;
    },
  });

  if (!enabled || (!note && !shouldOfferGas(native.data?.value, status.data))) return null;

  async function request() {
    setBusy(true);
    setNote(null);
    try {
      const session = await ensureWalletSession(address, (message) => signMessageAsync({ message }));
      const response = await fetch(`${API_BASE_URL}/api/gas/first/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json().catch(() => ({})) as { message?: string; error?: string };
      setNote(response.ok ? data.message ?? "Sent." : data.error ?? "Free gas is not available right now.");
      if (response.ok) window.setTimeout(() => void native.refetch(), 4_000);
    } catch {
      setNote("Free gas is not available right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="free-gas" role="status">
      {!note && <p>{t("gas.need")}</p>}
      {!note && <button type="button" className="secondary-button" disabled={busy} onClick={() => void request()}>{busy ? t("gas.working") : t("gas.get")}</button>}
      {note && <p>{note}</p>}
    </div>
  );
}
