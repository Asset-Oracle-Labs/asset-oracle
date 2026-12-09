import { useQuery } from "@tanstack/react-query";
import { checkVerifyValidator } from "../verify/verifyValidatorApi";

export type ValidatorAccess =
  | { status: "checking" }
  | { status: "allowed"; source: "backend" }
  | { status: "denied"; backendListsWallet: false }
  | { status: "unavailable"; retry: () => void };

/** Access is based only on the five-wallet Asset Oracle Verify roster. No legacy market-manager roster or fallback. */
export function useValidatorAccess(address: string | undefined, networkReady: boolean): ValidatorAccess {
  const query = useQuery({
    queryKey: ["verify-validator-access", address?.toLowerCase()],
    queryFn: () => checkVerifyValidator(address!),
    enabled: Boolean(address && networkReady),
    staleTime: 5 * 60_000,
    retry: 2,
  });
  if (!address) return { status: "denied", backendListsWallet: false };
  if (query.isPending) return { status: "checking" };
  if (query.isError) return { status: "unavailable", retry: () => { void query.refetch(); } };
  return query.data?.enabled === true && query.data?.validator === true
    ? { status: "allowed", source: "backend" }
    : { status: "denied", backendListsWallet: false };
}
