/**
 * How a pause on a wallet's rewards works, in the words shown in the Terms (section 10) and the ambassador
 * programme rules. They match the rewards pot: a pause needs a recorded reason, earnings stay claimable once it is
 * lifted, and a week's unclaimed balance returns to the pot after its 180-day claim window.
 */
export const REWARDS_PAUSE_TERMS = [
  "We may pause rewards for a wallet while we look into suspected fraud, fake referrals or a breach of these terms, and every pause is recorded with its reason.",
  "Your earnings stay yours during a pause, and once it's lifted you can claim them as usual.",
  "Each week's rewards can be claimed for 180 days, so if a wallet is still paused when that time runs out, that week's unclaimed rewards go back into the rewards pot.",
  "If your wallet is paused, we'll say so on your Claims page, and you can contact support to explain or ask for a review.",
] as const;
