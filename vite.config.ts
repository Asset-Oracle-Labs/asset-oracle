import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { buildNetwork, networkBuildErrors } from "./src/config/network";
import { fillSiteUrl } from "./src/config/siteMeta";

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
      // Fill %SITE_URL% in index.html (canonical link, social preview tags) with this network's site.
      { name: "asset-oracle-site-url", transformIndexHtml: (html: string) => fillSiteUrl(html, network.siteUrl) },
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
