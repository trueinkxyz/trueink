import type { NetworkId } from "./chains";

export type CanonicalAsset = {
  network: "mainnet";
  address: string;
  symbol: string;
  name: string;
  kind: "stablecoin" | "wrapped-native" | "bridged";
};

// Addresses verified on Ink Mainnet Blockscout. Match by network + address only.
export const CANONICAL_MAINNET: CanonicalAsset[] = [
  {
    network: "mainnet",
    address: "0x0200c29006150606b650577bbe7b6248f58470c1",
    symbol: "USDT0",
    name: "USDT0",
    kind: "stablecoin",
  },
  {
    network: "mainnet",
    address: "0x2d270e6886d130d724215a266106e6832161eaed",
    symbol: "USDC",
    name: "USD Coin",
    kind: "stablecoin",
  },
  {
    network: "mainnet",
    address: "0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98",
    symbol: "KBTC",
    name: "Kraken Wrapped BTC",
    kind: "bridged",
  },
  {
    network: "mainnet",
    address: "0x4200000000000000000000000000000000000006",
    symbol: "WETH",
    name: "Wrapped Ether",
    kind: "wrapped-native",
  },
];

const BY_KEY = new Map(CANONICAL_MAINNET.map((item) => [`${item.network}:${item.address}`, item]));

export function canonicalAsset(network: NetworkId, address: string): CanonicalAsset | null {
  return BY_KEY.get(`${network}:${address.toLowerCase()}`) ?? null;
}

export function canonicalNote(asset: CanonicalAsset): string {
  const kind =
    asset.kind === "stablecoin"
      ? "canonical stablecoin"
      : asset.kind === "wrapped-native"
        ? "wrapped native asset"
        : "bridged asset";
  return `${asset.symbol} (${asset.name}) is a verified ${kind} on Ink Mainnet. Canonical stablecoins, wrapped native assets, and bridged tokens normally use upgradeable proxies, mint/burn/blacklist/pause controls, or concentrated bridge and custody supply. Deductions on this report describe those raw contract and holder mechanics. They are not an assertion of malicious intent. The score is unchanged.`;
}
