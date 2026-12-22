import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import Link from "next/link";
import { Emblem } from "@/components/Emblem";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const serif = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "TrueInk — Proof of Builder for Ink",
  description: "Open-source, tokenless scanner and no-code fair-launch studio for the Ink L2. Canonical site: trueink.xyz. Independent of Kraken, Payward, and the Ink Foundation.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="TrueInk" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className={`${sans.variable} ${serif.variable} ${mono.variable} ${sans.className}`}>
        <header className="shell top">
          <Link href="/" className="brand">
            <Emblem />
            <strong>TrueInk</strong>
          </Link>
          <nav className="nav">
            <Link href="/">Scanner</Link>
            <Link href="/launch">Launch studio</Link>
            <Link href="/leaderboard">Leaderboard</Link>
            <Link href="/mcp">MCP</Link>
          </nav>
        </header>
        <main className="shell">{children}</main>
        <footer className="shell footer">
          TrueInk is an independent MIT-licensed project at trueink.xyz. It is not affiliated with, endorsed by, or operated by Kraken, Payward, or the Ink Foundation.
          Scores are evidence summaries, not investment advice. There is no platform token and no presale.
        </footer>
      </body>
    </html>
  );
}
