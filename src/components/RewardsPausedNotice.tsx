import { useReadContracts } from "wagmi";
import { isAddress, type Address } from "viem";
import { chainNameFor, configuredRewardsPots, REWARDS_POT_ABI } from "../config/rewardsPots";
import { pausedChainIds, rewardsPausedText } from "../utils/rewards";
import { SITE } from "../config/site";

/**
 * Says so when the rewards pot has paused (frozen) this wallet's rewards on any chain. It reads the pot's public
 * `frozen(wallet)` on each chain whose pot is set, so it shows nothing until the pots are deployed and set.
 */
export function RewardsPausedNotice({ address }: { address?: string }) {
  const pots = configuredRewardsPots();
  const wallet = address && isAddress(address) ? (address as Address) : undefined;
  const { data } = useReadContracts({
    contracts: pots.map(({ chainId, pot }) => ({
      address: pot, abi: REWARDS_POT_ABI, functionName: "frozen" as const, args: [wallet ?? "0x0000000000000000000000000000000000000000"] as const, chainId,
    })),
    query: { enabled: Boolean(wallet) && pots.length > 0 },
  });
  if (!wallet || !data) return null;
  const paused = pausedChainIds(pots.map(({ chainId }, index) => ({ chainId, frozen: data[index]?.result })));
  const text = rewardsPausedText(paused.map(chainNameFor));
  if (!text) return null;
  return (
    <div className="rewards-paused-notice" role="status">
      <strong>Rewards paused</strong>
      <p>{text}</p>
      <p>To explain or ask for a review, contact support at <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</p>
    </div>
  );
}
