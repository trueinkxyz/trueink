import { keccak256, toBytes } from "viem";
import { NETWORKS, type NetworkId } from "./chains";

export type ListingFields = {
  network: NetworkId;
  address: string;
  name: string;
  symbol: string;
  description: string;
  githubUrl: string;
  websiteUrl: string;
  xHandle: string;
  manifestHash: string;
  artworkHash: string;
};

export function httpsUrl(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return "";
    return url.toString().slice(0, 300);
  } catch {
    return "";
  }
}

export function githubUrl(value: unknown): string {
  const url = httpsUrl(value);
  if (!url) return "";
  const parsed = new URL(url);
  if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") return "";
  return url;
}

export function normalizeXHandle(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 32);
}

export function normalizeManifestHash(value: unknown): string {
  if (typeof value !== "string" || !/^0x[a-fA-F0-9]{64}$/.test(value)) return "";
  return value.toLowerCase();
}

export function canonicalListing(fields: ListingFields): string {
  return JSON.stringify({
    address: fields.address.toLowerCase(),
    artworkHash: fields.artworkHash,
    chainId: NETWORKS[fields.network].chainId,
    description: fields.description,
    githubUrl: fields.githubUrl,
    manifestHash: fields.manifestHash.toLowerCase(),
    name: fields.name,
    network: fields.network,
    symbol: fields.symbol,
    websiteUrl: fields.websiteUrl,
    xHandle: fields.xHandle,
  });
}

export function artworkDigest(artworkBase64: string): string {
  if (!artworkBase64) return "";
  return keccak256(toBytes(artworkBase64));
}

export function listingPayloadHash(fields: ListingFields): `0x${string}` {
  return keccak256(toBytes(canonicalListing(fields)));
}

export function registrationMessage(input: {
  network: NetworkId;
  address: string;
  nonce: string;
  issuedAt: number;
  payloadHash: string;
}): string {
  return [
    "TrueInk launch registration",
    "domain: trueink.xyz",
    `chainId: ${NETWORKS[input.network].chainId}`,
    `token: ${input.address.toLowerCase()}`,
    `nonce: ${input.nonce}`,
    `issuedAt: ${input.issuedAt}`,
    `payloadHash: ${input.payloadHash.toLowerCase()}`,
  ].join("\n");
}

export function listingFromInput(input: {
  network: NetworkId;
  address: string;
  name?: unknown;
  symbol?: unknown;
  description?: unknown;
  githubUrl?: unknown;
  websiteUrl?: unknown;
  xHandle?: unknown;
  manifestHash?: unknown;
  artworkHash: string;
}): ListingFields {
  return {
    network: input.network,
    address: input.address.toLowerCase(),
    name: typeof input.name === "string" ? input.name.trim().slice(0, 64) : "",
    symbol: typeof input.symbol === "string" ? input.symbol.trim().slice(0, 16) : "",
    description: typeof input.description === "string" ? input.description.trim().slice(0, 600) : "",
    githubUrl: githubUrl(input.githubUrl),
    websiteUrl: httpsUrl(input.websiteUrl),
    xHandle: normalizeXHandle(input.xHandle),
    manifestHash: normalizeManifestHash(input.manifestHash),
    artworkHash: input.artworkHash,
  };
}
