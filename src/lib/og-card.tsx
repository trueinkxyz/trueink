import { ImageResponse } from "next/og";
import { deductionsFromScan, riskLabel, shortAddress } from "./report-view";
import type { ScanResult } from "./scan";

const SIZE = { width: 1200, height: 630 };

function toneColor(tone: "good" | "warn" | "bad" | "muted"): string {
  if (tone === "good") return "#3dbe7a";
  if (tone === "warn") return "#d6b15a";
  if (tone === "bad") return "#e06a6a";
  return "#a7a6b3";
}

function ring(score: number | null, color: string) {
  const radius = 78;
  const circ = 2 * Math.PI * radius;
  const clamped = score == null ? 0 : Math.max(0, Math.min(100, score));
  return (
    <svg width="200" height="200" viewBox="0 0 200 200">
      <circle cx="100" cy="100" r={radius} fill="none" stroke="#1b1b28" strokeWidth="12" />
      <circle
        cx="100"
        cy="100"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="12"
        strokeDasharray={`${(clamped / 100) * circ} ${circ}`}
        transform="rotate(-90 100 100)"
      />
    </svg>
  );
}

export function tokenOgImage(input: {
  address: string;
  scan: ScanResult | null;
  status: "scored" | "unavailable" | "invalid";
  detail?: string;
}): ImageResponse {
  const scan = input.scan;
  const risk = scan ? riskLabel(scan.score) : null;
  const color = risk ? toneColor(risk.tone) : toneColor("muted");
  const deductions = scan ? deductionsFromScan(scan).slice(0, 2) : [];
  const title = scan ? `${scan.symbol} · ${scan.name}` : input.status === "invalid" ? "Invalid address" : "Scan unavailable";
  const subtitle = scan
    ? `${shortAddress(scan.address)} · ${scan.network === "mainnet" ? "Ink Mainnet" : "Ink Sepolia"}`
    : shortAddress(input.address.startsWith("0x") ? input.address : "0x0000000000000000000000000000000000000000");

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          background: "#09090f",
          color: "#f5f4f0",
          padding: "48px 56px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", color: "#7132f5", letterSpacing: "0.18em", fontSize: 20 }}>TRUEINK FORENSIC REPORT</div>
          <div style={{ display: "flex", color: "#a7a6b3", fontSize: 20 }}>trueink.xyz</div>
        </div>
        <div style={{ display: "flex", marginTop: 36, gap: 40, alignItems: "center" }}>
          <div style={{ display: "flex", position: "relative", width: 200, height: 200, alignItems: "center", justifyContent: "center" }}>
            {ring(scan?.score ?? null, color)}
            <div style={{ display: "flex", position: "absolute", fontSize: 42, color: "#f5f4f0" }}>
              {scan ? String(scan.score) : "—"}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 54, lineHeight: 1.05 }}>{title.slice(0, 42)}</div>
            <div style={{ display: "flex", marginTop: 12, color: "#a7a6b3", fontSize: 24 }}>{subtitle}</div>
            <div style={{ display: "flex", marginTop: 18, gap: 12 }}>
              <div style={{ display: "flex", border: `1px solid ${color}`, color, padding: "6px 12px", fontSize: 20 }}>
                {risk ? risk.label : input.status === "invalid" ? "Invalid address" : "Data unavailable"}
              </div>
              {scan ? (
                <div style={{ display: "flex", border: "1px solid #2a2a3a", color: "#a7a6b3", padding: "6px 12px", fontSize: 20 }}>
                  {scan.score} / 100
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, gap: 10 }}>
          {scan && deductions.length === 0 ? (
            <div style={{ display: "flex", color: "#a7a6b3", fontSize: 22 }}>No points were deducted on this scan.</div>
          ) : null}
          {deductions.map((item) => (
            <div key={item.id} style={{ display: "flex", gap: 16, fontSize: 22 }}>
              <div style={{ display: "flex", width: 64, color: "#f5f4f0" }}>{item.delta}</div>
              <div style={{ display: "flex", color: "#a7a6b3", flex: 1 }}>{item.explanation}</div>
            </div>
          ))}
          {!scan ? (
            <div style={{ display: "flex", color: "#a7a6b3", fontSize: 22 }}>
              {input.detail || "Live score data is unavailable for this address."}
            </div>
          ) : null}
        </div>
      </div>
    ),
    SIZE,
  );
}
