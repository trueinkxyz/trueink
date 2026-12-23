import type { Metadata } from "next";
import Link from "next/link";
import { TokenReport } from "@/components/TokenReport";
import { normalizeAddress } from "@/lib/chains";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ network?: string }>;
}): Promise<Metadata> {
  const { address: raw } = await params;
  const query = await searchParams;
  const address = normalizeAddress(raw);
  if (!address) {
    return { title: "Invalid address · TrueInk" };
  }
  const network = query.network === "sepolia" ? "sepolia" : "mainnet";
  const image = network === "sepolia"
    ? `https://trueink.xyz/api/og/token/${address}?network=sepolia`
    : `https://trueink.xyz/api/og/token/${address}`;
  return {
    title: `${address} · TrueInk`,
    openGraph: {
      title: "TrueInk forensic report",
      url: `https://trueink.xyz/token/${address}`,
      images: [{ url: image, width: 1200, height: 630, alt: "TrueInk token report" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "TrueInk forensic report",
      images: [image],
    },
  };
}

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ network?: string }>;
}) {
  const { address: raw } = await params;
  const query = await searchParams;
  const address = normalizeAddress(raw);
  if (!address) {
    return (
      <div className="state">
        <div className="kicker">Invalid address</div>
        <h1>That address is not valid</h1>
        <p className="lede">Paste a 20-byte token address that starts with 0x and contains 40 hexadecimal characters.</p>
        <p><Link href="/">Return to the scanner</Link></p>
      </div>
    );
  }
  if (query.network && query.network !== "mainnet" && query.network !== "sepolia") {
    return (
      <div className="state">
        <div className="kicker">Unsupported network</div>
        <h1>That network is not supported</h1>
        <p className="lede">TrueInk scans Ink Mainnet and Ink Sepolia only.</p>
        <p><Link href={`/token/${address}?network=mainnet`}>Scan on Ink Mainnet</Link></p>
      </div>
    );
  }
  const network = query.network === "sepolia" ? "sepolia" : "mainnet";
  return <TokenReport address={address} network={network} />;
}
