import type { FaqItem } from "../content/faq";

/**
 * Search-engine settings in one place: each page's title and description, which pages search engines may list,
 * the sitemap, robots.txt, and the structured data (Asset Oracle, its founder, the FAQ) that search engines read.
 * Only mainnet is listed in search results; testnet asks search engines not to list it.
 */
export type PageMeta = { path: string; title: string; description: string; index: boolean };

const DEFAULT_DESCRIPTION =
  "Prediction markets on crypto, sports, RWA and the economy. Each result follows a named data source and is settled on-chain.";

export const PAGE_META: Record<string, PageMeta> = {
  "Not Found": { path: "/", title: "Page not found | Asset Oracle", description: "This address does not exist on Asset Oracle.", index: false },
  Home: { path: "/", title: "Asset Oracle | Predict real-world outcomes, settled on-chain", description: DEFAULT_DESCRIPTION, index: true },
  Developers: { path: "/developers", title: "Developer API | Asset Oracle: real-world outcomes and evidence", description: "Read published markets, final results and the evidence behind each result from your own app. Free to start, with paid plans for higher limits.", index: true },
  Agents: { path: "/agents", title: "Connect your AI | Asset Oracle in Claude, ChatGPT, VS Code and more", description: "Add the Asset Oracle connector to your AI app to ask about markets and Quick Rounds and prepare predictions you confirm in your own wallet.", index: true },
  "Terms of Service": { path: "/terms", title: "Terms of Service | Asset Oracle", description: "The terms for using Asset Oracle.", index: true },
  Privacy: { path: "/privacy", title: "Privacy Policy | Asset Oracle", description: "How Asset Oracle handles your information.", index: true },
  Status: { path: "/status", title: "Status | Asset Oracle", description: "Live health of the Asset Oracle server, bot and on-chain settlement.", index: true },
  Treasury: { path: "/treasury", title: "How fees work | Asset Oracle", description: "Asset Oracle's fees, their caps in the Markets contract, and where they go.", index: true },
  "Match Cards": { path: "/match-cards", title: "Match cards | Asset Oracle", description: "One stake across every market of one game. Every pick must win, and each extra pick doubles your share of the pot.", index: false },
  Stats: { path: "/stats", title: "Prediction stats | Asset Oracle", description: "Win rate, streaks, best calls and badges, read from the chain.", index: false },
  FAQ: { path: "/faq", title: "FAQ | Asset Oracle", description: "Answers about predicting, results, data, wallets and Asset Chain.", index: true },
  Contact: { path: "/contact", title: "Contact | Asset Oracle", description: "Get in touch with the Asset Oracle team.", index: true },
  "Track Record": { path: "/track-record", title: "Track record | Asset Oracle: every settled market and its proof", description: "Every settled Asset Oracle market with its result, the data behind it and how disputes ended.", index: true },
  Discover: { path: "/discover", title: "Discover | Asset Oracle: every live market", description: "Every live prediction market on Asset Oracle, arranged by category.", index: true },
  Search: { path: "/search", title: "Search markets | Asset Oracle", description: "Find any Asset Oracle market by its number or by what it is about.", index: false },
  // Personal or restricted pages: shown with a title, never listed in search results.
  Portfolio: { path: "/portfolio", title: "Portfolio | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Claims: { path: "/claims", title: "Claims | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  History: { path: "/history", title: "History | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  "My Proposals": { path: "/my-proposals", title: "My Proposals | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Referrals: { path: "/referrals", title: "Referrals | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Leaderboard: { path: "/leaderboard", title: "Leaderboard | Asset Oracle", description: "Who has the most Asset Oracle points this week, this season and all time.", index: true },
  Ambassador: { path: "/ambassador", title: "Ambassador | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Admin: { path: "/admin", title: "Admin | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  "Market Creators": { path: "/market-creators", title: "Market Creators | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  "Support Admin": { path: "/support-admin", title: "Support Admin | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Validators: { path: "/validators", title: "Validators | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Guide: { path: "/guide", title: "Guide | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
  Settings: { path: "/settings", title: "Settings | Asset Oracle", description: DEFAULT_DESCRIPTION, index: false },
};

export const FOUNDER = {
  name: "Dreazy Empire",
  realName: "Damilare Ogunmodede",
  jobTitle: "Founder & CEO",
  profiles: [
    "https://x.com/dreazyempire",
    "https://www.linkedin.com/in/dreazyempire",
    "https://t.me/dreazyempire",
    "https://www.tiktok.com/@dreazyempire",
    "https://zindavi.com/dreazyempire",
  ],
};

// Asset Oracle's own profiles, as linked in the site footer. Google reads them as the same project as this site.
export const ORGANIZATION_PROFILES = ["https://x.com/assetoracle", "https://t.me/assetoracle", "https://discord.gg/2HfFcsWEFq", "https://github.com/Asset-Oracle-Labs"];

/** Other names people search for, so Google ties them to this project's name "Asset Oracle". */
export const ALTERNATE_NAMES = ["Asset Oracle App", "AssetOracle", "assetoracleapp.xyz"];

const base = (siteUrl: string) => siteUrl.replace(/\/+$/, "");

export function robotsTxt(siteUrl: string, listed: boolean): string {
  if (!listed) return "# Testnet: crawl allowed so search engines see each page's noindex tag.\nUser-agent: *\nAllow: /\n";
  // "Not Found" has no address of its own (path "/"), so it must never become "Disallow: /", which blocks the whole site.
  const privatePaths = [...new Set(Object.values(PAGE_META).filter((page) => !page.index && page.path !== "/").map((page) => `Disallow: ${page.path}`))];
  return ["User-agent: *", "Allow: /", ...privatePaths, "", `Sitemap: ${base(siteUrl)}/sitemap.xml`, ""].join("\n");
}

export function sitemapXml(siteUrl: string, today: string): string {
  const urls = Object.values(PAGE_META).filter((page) => page.index).map((page) =>
    `  <url><loc>${base(siteUrl)}${page.path === "/" ? "/" : page.path}</loc><lastmod>${today}</lastmod><changefreq>${page.path === "/" || page.path === "/discover" ? "daily" : "monthly"}</changefreq><priority>${page.path === "/" ? "1.0" : page.path === "/discover" ? "0.9" : "0.6"}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Structured data for search engines (JSON-LD): Asset Oracle, its founder, the website and the FAQ. Not shown on the page. */
export function structuredDataJson(siteUrl: string, faq: FaqItem[]): string {
  const site = base(siteUrl);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${site}/#organization`,
        name: "Asset Oracle",
        alternateName: ALTERNATE_NAMES,
        url: `${site}/`,
        logo: { "@type": "ImageObject", url: `${site}/icon-512.png`, width: 512, height: 512 },
        description: DEFAULT_DESCRIPTION,
        founder: { "@id": `${site}/#founder` },
        sameAs: ORGANIZATION_PROFILES,
      },
      {
        "@type": "Person",
        "@id": `${site}/#founder`,
        name: FOUNDER.name,
        alternateName: FOUNDER.realName,
        jobTitle: FOUNDER.jobTitle,
        worksFor: { "@id": `${site}/#organization` },
        sameAs: FOUNDER.profiles,
      },
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        url: `${site}/`,
        name: "Asset Oracle",
        alternateName: ALTERNATE_NAMES,
        inLanguage: "en",
        publisher: { "@id": `${site}/#organization` },
      },
      {
        "@type": "FAQPage",
        "@id": `${site}/#faq`,
        mainEntity: faq.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };
  // "<" is escaped so the JSON can never close its <script> tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
