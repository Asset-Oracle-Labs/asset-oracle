import { encodeAbiParameters, keccak256, stringToHex, type Address, type Hex } from "viem";

/**
 * The keys the escrow may store this wallet's payment under: the proposal ID's hash on the live escrow, and
 * keccak256(abi.encode(payer, proposalId)) on escrow V2 (audit D10). Pure.
 */
export function proposalPaymentKeys(payer: Address, proposalId: string): [Hex, Hex] {
  const id = keccak256(stringToHex(proposalId));
  return [id, keccak256(encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [payer, id]))];
}
