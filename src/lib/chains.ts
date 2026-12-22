export type NetworkId = "mainnet" | "sepolia";

export type NetworkConfig = {
  id: NetworkId;
  label: string;
  chainId: number;
  chainIdHex: `0x${string}`;
  rpcUrl: string;
  explorer: string;
  explorerApi: string;
};

export const NETWORKS: Record<NetworkId, NetworkConfig> = {
  mainnet: {
    id: "mainnet",
    label: "Ink Mainnet",
    chainId: 57073,
    chainIdHex: "0xdef1",
    rpcUrl: "https://rpc-gel.inkonchain.com",
    explorer: "https://explorer.inkonchain.com",
    explorerApi: "https://explorer.inkonchain.com/api/v2",
  },
  sepolia: {
    id: "sepolia",
    label: "Ink Sepolia",
    chainId: 763373,
    chainIdHex: "0xba5ed",
    rpcUrl: "https://rpc-gel-sepolia.inkonchain.com",
    explorer: "https://explorer-sepolia.inkonchain.com",
    explorerApi: "https://explorer-sepolia.inkonchain.com/api/v2",
  },
};

export const QUICK_PICKS: { network: NetworkId; symbol: string; name: string; address: string }[] = [
  { network: "mainnet", symbol: "USDT0", name: "USDT0", address: "0x0200C29006150606B650577BBE7B6248F58470c1" },
  { network: "mainnet", symbol: "USDC", name: "USD Coin", address: "0x2D270e6886d130D724215A266106e6832161EAEd" },
  { network: "mainnet", symbol: "KBTC", name: "Kraken Wrapped BTC", address: "0x73E0C0d45E048D25Fc26Fa3159b0aA04BfA4Db98" },
  { network: "mainnet", symbol: "WETH", name: "Wrapped Ether", address: "0x4200000000000000000000000000000000000006" },
];

export function parseNetwork(value: unknown): NetworkId {
  return value === "sepolia" ? "sepolia" : "mainnet";
}

export function normalizeAddress(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

export const ZERO = "0x0000000000000000000000000000000000000000";
export const DEAD = "0x000000000000000000000000000000000000dead";
