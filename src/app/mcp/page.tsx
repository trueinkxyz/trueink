export default function McpPage() {
  const cursor = `{
  "mcpServers": {
    "trueink": {
      "url": "https://trueink.xyz/api/mcp"
    }
  }
}`;
  const call = `curl -sS https://trueink.xyz/api/mcp \\
  -H 'content-type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"trueink_score_token","arguments":{"address":"0x0200C29006150606B650577BBE7B6248F58470c1","network":"mainnet"}}}'`;

  return (
    <section style={{ padding: "36px 0" }}>
      <div className="kicker">Agents</div>
      <h1>Read-only MCP</h1>
      <p className="lede">
        POST JSON-RPC 2.0 to <span className="mono">/api/mcp</span> on this host, or to the canonical
        TrueInk endpoint at <span className="mono">https://trueink.xyz/api/mcp</span>. The server exposes
        two read-only tools. It never asks for a private key and never submits a transaction.
      </p>
      <h2>Tools</h2>
      <table>
        <thead><tr><th>Tool</th><th>Arguments</th></tr></thead>
        <tbody>
          <tr><td className="mono">trueink_score_token</td><td><span className="mono">address</span>, optional <span className="mono">network</span> (<span className="mono">mainnet</span> or <span className="mono">sepolia</span>)</td></tr>
          <tr><td className="mono">trueink_leaderboard</td><td>optional <span className="mono">limit</span>, optional <span className="mono">network</span></td></tr>
        </tbody>
      </table>
      <p>Leaderboard rows use <span className="mono">trueink_launched</span>. See the <a href="/api">API documentation</a> for REST routes, badges, and webhook setup.</p>
      <h2 style={{ marginTop: 28 }}>Cursor, Claude, or Grok Bot</h2>
      <p>Use the HTTP URL of this deployment. Relative path <span className="mono">/api/mcp</span> works on the current host.</p>
      <pre>{cursor}</pre>
      <h2>Score a token</h2>
      <pre>{call}</pre>
      <h2>Handshake</h2>
      <pre>{`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"agent","version":"0"}}}`}</pre>
    </section>
  );
}
