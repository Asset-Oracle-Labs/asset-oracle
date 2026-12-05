/**
 * Asset Oracle Verify and Markets V5 (the new mainnet pair). Markets V5 asks Verify for every result; validators vote
 * on Verify. Older market contracts (V3, V4) have no `verify()` and keep their own validators.
 */

/** Read from a market contract: a version 5 contract returns its Verify address; older ones revert. */
export const marketManagerV5Abi = [
  { type: "function", name: "verify", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "verifyQuestionId", stateMutability: "view", inputs: [{ name: "marketId", type: "uint256" }], outputs: [{ type: "uint256" }] },
  // Milestone 3: several picks in one transaction (all or nothing, at most 10), used by the match card.
  {
    type: "function", name: "stakeMany", stateMutability: "nonpayable",
    inputs: [{ name: "marketIds", type: "uint256[]" }, { name: "yesSides", type: "bool[]" }, { name: "stakeAmounts", type: "uint256[]" }],
    outputs: [],
  },
] as const;

export const assetOracleVerifyAbi = [
  // Option C: "Vote on all" (newer Verify only; MAX_BATCH_VOTES answers only on a Verify that has voteMany).
  { type: "function", name: "MAX_BATCH_VOTES", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function", name: "voteMany", stateMutability: "nonpayable",
    inputs: [{ name: "questionIds", type: "uint256[]" }, { name: "outcomes", type: "uint8[]" }, { name: "evidenceHashes", type: "bytes32[]" }],
    outputs: [],
  },
  {
    type: "function", name: "getQuestion", stateMutability: "view", inputs: [{ name: "questionId", type: "uint256" }],
    outputs: [{
      type: "tuple",
      components: [
        { name: "requester", type: "address" }, { name: "ref", type: "uint256" }, { name: "challengePeriod", type: "uint64" },
        { name: "askedAt", type: "uint64" }, { name: "proposedAt", type: "uint64" }, { name: "disputeFiledAt", type: "uint64" },
        { name: "finalizedAt", type: "uint64" }, { name: "status", type: "uint8" }, { name: "outcome", type: "uint8" },
        { name: "decidedBy", type: "uint8" }, { name: "disputed", type: "bool" }, { name: "challengedOutcome", type: "uint8" },
        { name: "evidenceHash", type: "bytes32" }, { name: "disputeEvidenceHash", type: "bytes32" },
      ],
    }],
  },
  {
    type: "function", name: "vote", stateMutability: "nonpayable",
    inputs: [{ name: "questionId", type: "uint256" }, { name: "outcome", type: "uint8" }, { name: "evidenceHash", type: "bytes32" }], outputs: [],
  },
  {
    type: "function", name: "voteOnDispute", stateMutability: "nonpayable",
    inputs: [{ name: "questionId", type: "uint256" }, { name: "outcome", type: "uint8" }, { name: "evidenceHash", type: "bytes32" }], outputs: [],
  },
  {
    type: "function", name: "hasVoted", stateMutability: "view",
    inputs: [{ name: "questionId", type: "uint256" }, { name: "disputeRound", type: "bool" }, { name: "account", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function", name: "voteCount", stateMutability: "view",
    inputs: [{ name: "questionId", type: "uint256" }, { name: "round", type: "uint8" }, { name: "voteKey", type: "bytes32" }],
    outputs: [{ type: "uint8" }],
  },
  { type: "function", name: "VOTES_TO_DECIDE", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
] as const;

/** AssetOracleVerify.Status */
export const VERIFY_QUESTION_STATUS = { NONE: 0, VOTING: 1, PROPOSED: 2, DISPUTED: 3, FINAL: 4 } as const;
/** AssetOracleVerify.DecidedBy */
export const VERIFY_DECIDED_BY = { NONE: 0, VOTES: 1, SPLIT: 2, VOTING_DEADLINE: 3, DISPUTE_TIMEOUT: 4 } as const;
export const VERIFY_VOTING_PERIOD_SECONDS = 48 * 3600;
export const VERIFY_DISPUTE_TIMEOUT_SECONDS = 7 * 24 * 3600;
