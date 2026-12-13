/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_NETWORK?: "testnet" | "mainnet";
  readonly VITE_API_URL?: string;
  readonly VITE_SHOW_MAINNET_MARKETS?: string;
  readonly VITE_DEVELOPER_API_URL?: string;
  readonly VITE_MARKET_MANAGER_ADDRESS?: string;
  readonly VITE_REOWN_PROJECT_ID?: string;
  readonly VITE_ADMIN_WALLET_ADDRESSES?: string;
}
