/**
 * Markets decided from an official release (owner, 29 Dec 2026: "Add release pictures"). These cards used to show the
 * initials "OR". Known releases get their own name, tag and badge; any other one gets the general release badge.
 * Wealth markets (a person on Forbes) and award markets (Culture > Awards) have their own cards, so they are left out.
 */
export type OfficialReleaseTopic = "kenya-inflation" | "nigeria-inflation" | "ghana-inflation" | "south-africa-inflation" | "official-release";

export type OfficialRelease = {
  topic: OfficialReleaseTopic;
  tag: string;
  source: string;
  title: string;
  subtitle: string;
  headline: { label: string; value: string };
};

type KnownRelease = { host: string; about: RegExp } & Omit<OfficialRelease, "headline">;

const KNOWN: readonly KnownRelease[] = [
  { host: "knbs.or.ke", about: /inflation/i, topic: "kenya-inflation", tag: "INFLATION", source: "KNBS", title: "Kenya Inflation", subtitle: "Monthly figure" },
  { host: "nigerianstat.gov.ng", about: /inflation/i, topic: "nigeria-inflation", tag: "INFLATION", source: "NBS", title: "Nigeria Inflation", subtitle: "Monthly figure" },
  { host: "statsghana.gov.gh", about: /inflation/i, topic: "ghana-inflation", tag: "INFLATION", source: "GSS", title: "Ghana Inflation", subtitle: "Monthly figure" },
  { host: "statssa.gov.za", about: /inflation/i, topic: "south-africa-inflation", tag: "INFLATION", source: "STATS SA", title: "South Africa Inflation", subtitle: "Monthly figure" },
];

/** "https://www.knbs.or.ke/release-calendar/" becomes "knbs.or.ke"; "" when there is no address. */
export function releaseHost(url: unknown): string {
  if (typeof url !== "string" || !url.trim()) return "";
  try { return new URL(url.trim()).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

export function officialReleaseOf(query: Record<string, unknown> | null | undefined, question = ""): OfficialRelease | null {
  const q = query ?? {};
  if (typeof q.person === "string" && q.person.trim()) return null;
  if (typeof q.cultureTab === "string" && q.cultureTab.trim()) return null;
  const host = releaseHost(q.officialUrl);
  // "Will Kenya's inflation for December 2026 be higher than the month before?"
  const headline = /\bhigher than (the|last) month\b|\brise\b/i.test(question)
    ? { label: "Yes if", value: "It rises" }
    : { label: "Answer", value: "Yes or no" };
  const known = KNOWN.find((release) => release.host === host && release.about.test(question));
  if (known) {
    const { host: _host, about: _about, ...labels } = known;
    return { ...labels, headline };
  }
  return { topic: "official-release", tag: "RELEASE", source: "OFFICIAL SOURCE", title: "Official release", subtitle: host || "Published figure", headline };
}
