import { keccak256, toBytes } from "viem";

/**
 * The evidence fingerprint a validator's Verify vote commits. Verify counts votes as matching only when the answer
 * AND the fingerprint are the same, so all five validators must commit the same fingerprint for a market:
 * the bot's prepared evidence when there is one, else one fingerprint for the market itself. Each validator's own
 * source link is still saved off-chain. The backend accepts the same two fingerprints (validatorEvidenceVerification).
 */
export function sharedVoteFingerprint(chainId: number, manager: string, marketId: bigint, preparedEvidenceHash?: string | null): `0x${string}` {
  if (preparedEvidenceHash && /^0x[0-9a-f]{64}$/i.test(preparedEvidenceHash)) return preparedEvidenceHash.toLowerCase() as `0x${string}`;
  return keccak256(toBytes(`asset-oracle-verify-vote:${chainId}:${manager.toLowerCase()}:${marketId.toString()}`));
}
