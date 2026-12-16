/**
 * Facts about Asset Oracle that appear on several pages (contact, privacy, developers).
 * Keep them here so a change, such as the registered company name, is made once.
 */
export const SITE = {
  /** Shown on pages. Change to the registered name (for example "Asset Oracle Limited") once registration is complete. */
  legalName: "Asset Oracle",
  /** The public contact address. Support, API access, partnerships and security reports all go here. */
  contactEmail: "support@assetoracleapp.xyz",
  /** How long we promise to take to reply. */
  replyTime: "3 business days",
  /** Public documentation (user guides, contracts, developer API). GitBook keeps each page under its section, as
   *  SUMMARY.md groups them (for example /developers/api-terms), so a link must include the section folder. */
  docsUrl: "https://docs.assetoracleapp.xyz",
  social: {
    x: "https://x.com/assetoracle",
    telegram: "https://t.me/assetoracle",
    discord: "https://discord.gg/2HfFcsWEFq",
  },
} as const;

/** A mailto link with a subject, or null while no contact address is set. */
export function mailtoLink(subject: string, address: string = SITE.contactEmail): string | null {
  const email = address.trim();
  if (!email) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}
