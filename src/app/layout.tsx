import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://trueink.xyz"),
  title: "TrueInk — Proof of Builder for Ink",
  description: "Open-source, tokenless scanner and no-code fair-launch studio for the Ink L2. Canonical site: trueink.xyz. Independent of Kraken, Payward, and the Ink Foundation.",
  openGraph: {
    title: "TrueInk",
    description: "Proof of Builder scanner and no-code fair-launch studio for Ink.",
    url: "https://trueink.xyz",
    siteName: "TrueInk",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "TrueInk" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TrueInk",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${display.variable} ${mono.variable} ${sans.className}`}>
        <header className="shell top">
          <Link href="/" className="brand">
            <img src="/brand/mark.png" alt="" width={36} height={46} />
            <strong>TrueInk</strong>
          </Link>
          <nav className="nav">
            <Link href="/">Scanner</Link>
            <Link href="/launch">Launch studio</Link>
            <Link href="/leaderboard">Leaderboard</Link>
            <Link href="/methodology">Methodology</Link>
            <Link href="/api">API</Link>
            <Link href="/docs/integrations">Integrations</Link>
            <Link href="/mcp">MCP</Link>
          </nav>
        </header>
        <main className="shell">{children}</main>
        <footer className="shell footer">
          TrueInk is an independent MIT-licensed project at trueink.xyz. It is not affiliated with, endorsed by, or operated by Kraken, Payward, or the Ink Foundation.
          Scores are evidence summaries, not financial advice. There is no platform token and no presale.
          {" "}<Link href="/methodology">Read the scoring methodology</Link>.
          {" "}<Link href="/api">API</Link>.
          {" "}<Link href="/docs/integrations">Integrations</Link>.
          {" "}<Link href="/methodology#audit">Audit and roadmap</Link>.
        </footer>
      </body>
    </html>
  );
}
