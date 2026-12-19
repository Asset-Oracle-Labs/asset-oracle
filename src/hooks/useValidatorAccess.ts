import { useQuery } from "@tanstack/react-query";
import { checkVerifyValidator } from "../verify/verifyValidatorApi";
import { readPersisted, writePersisted } from "../data/persist";
import { roleCheckState, type VerifyCheck } from "../utils/roleCheck";

export type ValidatorAccess =
  | { status: "checking" }
  | { status: "allowed"; source: "backend" }
  | { status: "denied"; backendListsWallet: false }
  | { status: "unavailable"; retry: () => void };

const SAVED_FOR_MS = 6 * 60 * 60_000;

/**
 * Is this wallet on Asset Oracle Verify's five-wallet roster (and is Verify on)? One shared check for the whole site.
 * The last answer the server gave is kept for this browser tab, so a reload while the server restarts after a deploy
 * still opens the dashboard. Failed requests are retried (up to about a minute while the server restarts) and are
 * never cached as "not a validator".
 */
export function useVerifyValidatorCheck(address: string | undefined, enabled: boolean) {
  const storage = `verify-validator-check:${(address ?? "").toLowerCase()}`;
  return useQuery({
    queryKey: ["verify-validator-check", address?.toLowerCase()],
    queryFn: async () => {
      const answer = await checkVerifyValidator(address!);
      writePersisted(storage, answer, "session");
      return answer;
    },
    initialData: () => (address ? readPersisted<VerifyCheck>(storage, SAVED_FOR_MS, "session")?.value : undefined),
    initialDataUpdatedAt: () => (address ? readPersisted<VerifyCheck>(storage, SAVED_FOR_MS, "session")?.savedAt : undefined),
    enabled: enabled && Boolean(address),
    staleTime: 5 * 60_000,
  });
}

/** Access is based only on the five-wallet Asset Oracle Verify roster. No legacy market-manager roster or fallback. */
export function useValidatorAccess(address: string | undefined, networkReady: boolean): ValidatorAccess {
  const query = useVerifyValidatorCheck(address, networkReady);
  const state = roleCheckState({
    hasAddress: Boolean(address),
    allowed: query.data?.validator,
    isPending: query.isPending,
    isError: query.isError,
  });
  if (state === "checking") return { status: "checking" };
  if (state === "unavailable") return { status: "unavailable", retry: () => { void query.refetch(); } };
  if (state === "allowed") return { status: "allowed", source: "backend" };
  return { status: "denied", backendListsWallet: false };
}
