import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { buildNetwork, networkBuildErrors } from "./src/config/network";
import { fillIndexHtml, pageHtml } from "./src/config/siteMeta";
import { PAGE_META, robotsTxt, sitemapXml, structuredDataJson } from "./src/config/seo";
import { widgetScript } from "./src/widget/widgetScript";
import { faqItems } from "./src/content/faq";

export default defineConfig(({ command, mode }) => {
  // "." is the project root (where npm runs vite); avoids needing Node typings for process.cwd().
  const env = loadEnv(mode, ".", "VITE_");
  const network = buildNetwork(env);
  // A mainnet build must never ship without its own API and contract address.
  const errors = networkBuildErrors(env);
  if (command === "build" && errors.length > 0) {
    throw new Error(`Refusing to build for VITE_NETWORK=${network.name}:\n- ${errors.join("\n- ")}`);
  }

  return {
    // Serve assets from the origin root on every clean URL route.
    base: "/",
    plugins: [
      react(),
      // index.html placeholders (site address, robots tag, structured data), plus robots.txt and sitemap.xml, per
      // network. Only mainnet is listed in search results; testnet tells search engines not to list it.
      {
        name: "asset-oracle-seo",
        transformIndexHtml: (html: string) => {
          const filled = fillIndexHtml(html, {
            siteUrl: network.siteUrl,
            listed: !network.isTestnet,
            structuredData: structuredDataJson(network.siteUrl, faqItems({ isTestnet: network.isTestnet, feeTokenSymbol: network.feeToken.symbol })),
          });
          // Mainnet has its own browser-tab icon (the Asset Oracle mark); testnet keeps the original one.
          return network.isTestnet ? filled : filled
            .replace('href="/favicon-48.png"', 'href="/favicon-mainnet-48.png"')
            .replace('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
              '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-mainnet-192.png" />\n    <link rel="apple-touch-icon" href="/apple-touch-icon-mainnet.png" />');
        },
        generateBundle() {
          this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsTxt(network.siteUrl, !network.isTestnet) });
          // The embeddable market widget for other websites, pointed at this network's API and site.
          this.emitFile({ type: "asset", fileName: "widget.js", source: widgetScript(network.apiBaseUrl ?? "", network.siteUrl) });
          if (!network.isTestnet) {
            this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml(network.siteUrl, new Date().toISOString().slice(0, 10)) });
          }
        },
      },
      // Mainnet: one copy of index.html per public page (markets.html, faq.html, ...) with that page's own title,
      // description and canonical address. Cloudflare serves markets.html at /markets, so search engines see each
      // page as itself instead of as a copy of the home page. Testnet is never listed, so it gets none.
      // "post" so the finished index.html (with its script tags) is already in the bundle.
      {
        name: "asset-oracle-page-html",
        enforce: "post",
        generateBundle(_options, bundle) {
          if (network.isTestnet) return;
          const index = bundle["index.html"];
          if (!index || index.type !== "asset") throw new Error("Mainnet build: index.html was not in the bundle, so the per-page HTML could not be written.");
          const built = typeof index.source === "string" ? index.source : new TextDecoder().decode(index.source);
          for (const page of Object.values(PAGE_META)) {
            if (!page.index || page.path === "/") continue;
            this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}.html`, source: pageHtml(built, network.siteUrl, page) });
          }
        },
      },
    ],
    server: {
      host: "0.0.0.0",
      port: 5173,
    },
    preview: {
      host: "0.0.0.0",
      port: 4173,
    },
  };
});
