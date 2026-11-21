import { defineConfig } from "vitepress";

// Self-hosted docs for docs.assetoracleapp.xyz (Cloudflare Pages).
// The pages are the same Markdown files GitBook syncs; keep the sidebar below in step with SUMMARY.md.
export default defineConfig({
  title: "Asset Oracle Docs",
  description: "Documentation for Asset Oracle: prediction markets with evidence-based resolution on Asset Chain.",
  lang: "en-US",
  cleanUrls: true,
  // GitBook navigation file and internal runbooks are not published here.
  srcExclude: ["SUMMARY.md", "ENUGU-TESTNET-REHEARSAL.md", "NOVEMBER-2026-MARKET-PROPOSALS.md"],
  // GitBook uses README.md as the first page; VitePress needs index.md for "/".
  rewrites: { "README.md": "index.md" },
  head: [
    ["link", { rel: "icon", type: "image/png", href: "https://testnet.assetoracleapp.xyz/favicon-48.png" }],
    ["meta", { name: "theme-color", content: "#0b2a35" }],
  ],
  themeConfig: {
    logo: "https://testnet.assetoracleapp.xyz/icon-192.png",
    nav: [
      { text: "Testnet app", link: "https://testnet.assetoracleapp.xyz" },
      { text: "Developer API", link: "/developer-api" },
    ],
    search: { provider: "local" },
    outline: { level: [2, 3] },
    sidebar: [
      {
        text: "Introduction",
        items: [
          { text: "Welcome to Asset Oracle", link: "/" },
          { text: "How Asset Oracle Works", link: "/how-it-works" },
          { text: "Market Categories", link: "/market-categories" },
          { text: "Glossary", link: "/glossary" },
        ],
      },
      {
        text: "User Guide",
        items: [
          { text: "Wallets and Wallet Safety", link: "/wallets" },
          { text: "Participating in a Market", link: "/participating" },
          { text: "Fees", link: "/fees" },
          { text: "Testnet Setup", link: "/testnet-setup" },
          { text: "Testnet Tester Guide", link: "/TESTNET-TESTER-GUIDE" },
          { text: "Mainnet Setup", link: "/mainnet-setup" },
          { text: "Verified Contracts", link: "/verified-contracts" },
        ],
      },
      {
        text: "Markets",
        items: [
          { text: "Market Lifecycle", link: "/market-lifecycle" },
          { text: "Market Proposals", link: "/market-proposals" },
          { text: "Resolution and Evidence", link: "/resolution" },
          { text: "Disputes", link: "/disputes" },
        ],
      },
      {
        text: "Developer",
        items: [
          { text: "Developer API Overview", link: "/developer-api" },
          { text: "API Reference", link: "/api-reference" },
          { text: "API Keys and Plans", link: "/api-keys-and-plans" },
          { text: "JavaScript Quickstart", link: "/api-quickstart-javascript" },
          { text: "Protocol Architecture", link: "/protocol-architecture" },
        ],
      },
      {
        text: "Security & Resources",
        items: [
          { text: "Security", link: "/security" },
          { text: "Frequently Asked Questions", link: "/faq" },
          { text: "Documentation Changelog", link: "/changelog" },
        ],
      },
    ],
    socialLinks: [
      { icon: "x", link: "https://x.com/assetoracle" },
      { icon: "discord", link: "https://discord.gg/2HfFcsWEFq" },
    ],
    footer: {
      message: "Prediction markets carry risk. Nothing here is financial advice.",
      copyright: "© 2026 Asset Oracle",
    },
  },
});
