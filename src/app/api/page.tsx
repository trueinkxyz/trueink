import Link from "next/link";
import { ApiDocs } from "@/components/ApiDocs";

export default function ApiPage() {
  return (
    <article>
      <div className="kicker">Developers</div>
      <h1>TrueInk API</h1>
      <p className="lede">
        Public read endpoints for the TrueInk scanner. Scores are evidence summaries, not financial advice. TrueInk is not affiliated with Kraken, Payward, or the Ink Foundation.
      </p>
      <ApiDocs />
      <p style={{ marginTop: 28 }}>
        <Link href="/docs/integrations">Integrations reference</Link>
        {" · "}
        <Link href="/methodology#audit">Audit and roadmap</Link>
        {" · "}
        <Link href="/mcp">MCP setup</Link>
      </p>
    </article>
  );
}
