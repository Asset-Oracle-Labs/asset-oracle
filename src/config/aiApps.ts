import { NETWORK } from "./network";
import type { AiAppLogoId } from "../components/aiAppLogos";

/**
 * The Asset Oracle connector (MCP server) that AI apps add by its address. It needs no key; every action it prepares
 * is a link the person opens here and confirms in their own wallet.
 */
export const MCP_CONNECTOR_URL = NETWORK.name === "mainnet"
  ? "https://api.assetoracleapp.xyz/mcp"
  : "https://api-testnet.assetoracleapp.xyz/mcp";

/** Short name the setup commands and config files give the connector. */
export const MCP_SERVER_NAME = "asset-oracle";

export type AiApp = {
  /** Also the tile's anchor on the Agents page: /agents#claude. */
  id: string;
  name: string;
  /** Where the app runs, in a few words. */
  where: string;
  logo: AiAppLogoId | null;
  /** Set-up steps in the app's own menu names, checked against each app's help pages in December 2026. */
  steps: string[];
  /** Something to paste, when the app is set up by a command or a settings file. */
  snippet?: { label: string; code: string };
};

export const AI_APPS: AiApp[] = [
  {
    id: "claude",
    name: "Claude",
    where: "claude.ai, desktop and mobile",
    logo: "claude",
    steps: [
      "Copy the connector address above.",
      "In Claude, open Customize, then Connectors, and choose Add custom connector.",
      "Paste the address, name it Asset Oracle and choose Add.",
      "On Team and Enterprise plans an Owner adds it under Organization settings, then Connectors. The Free plan allows one custom connector.",
    ],
  },
  {
    id: "claude-code",
    name: "Claude Code",
    where: "terminal and code editors",
    logo: "claude-code",
    steps: [
      "Run this command in your terminal.",
      "Start Claude Code and type /mcp to check that Asset Oracle shows as connected.",
    ],
    snippet: {
      label: "Command",
      code: `claude mcp add --transport http ${MCP_SERVER_NAME} ${MCP_CONNECTOR_URL}`,
    },
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    where: "chatgpt.com on the web",
    logo: null,
    steps: [
      "Copy the connector address above.",
      "In ChatGPT on the web, open Plugins, select the plus button and choose Add custom MCP server.",
      "Name it Asset Oracle, paste the address as the Server URL and choose No authentication.",
      "Read the notice, choose I understand and want to continue, then Create as a plugin, and install it.",
    ],
  },
  {
    id: "vs-code",
    name: "VS Code with GitHub Copilot",
    where: "Copilot agent mode",
    logo: "github-copilot",
    steps: [
      "Open the Command Palette and run MCP: Add Server.",
      "Choose HTTP, paste the connector address and name it asset-oracle.",
      "Or add it to your mcp.json file, as below.",
    ],
    snippet: {
      label: "mcp.json",
      code: JSON.stringify({ servers: { [MCP_SERVER_NAME]: { type: "http", url: MCP_CONNECTOR_URL } } }, null, 2),
    },
  },
  {
    id: "grok-build",
    name: "Grok Build",
    where: "formerly Cursor",
    logo: null,
    steps: [
      "Add this to ~/.cursor/mcp.json for all projects, or .cursor/mcp.json in one project.",
      "Open Customize and turn Asset Oracle on.",
    ],
    snippet: {
      label: "mcp.json",
      code: JSON.stringify({ mcpServers: { [MCP_SERVER_NAME]: { url: MCP_CONNECTOR_URL } } }, null, 2),
    },
  },
];

/** The marks shown overlapping in the "Connect your AI" pill. */
export const PILL_LOGOS: AiAppLogoId[] = ["claude", "claude-code", "github-copilot"];

export const EXAMPLE_PROMPTS = [
  "What Asset Oracle markets close this week?",
  "Is a Quick Round open right now? What are the odds?",
  "Show the open positions for my wallet 0x…",
  "Prepare a 10 USDT YES prediction on market 14 and give me the link.",
];
