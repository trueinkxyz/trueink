import { riskLabel } from "./report-view";
import type { ScanResult } from "./scan";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function toneColor(tone: "good" | "warn" | "bad" | "muted"): string {
  if (tone === "good") return "#3dbe7a";
  if (tone === "warn") return "#d6b15a";
  if (tone === "bad") return "#e06a6a";
  return "#a7a6b3";
}

export function badgeSvg(input: {
  scan: ScanResult | null;
  state: "scored" | "unscanned" | "unavailable" | "ratelimited";
}): string {
  const scan = input.scan;
  const risk = scan ? riskLabel(scan.score) : null;
  const color = risk ? toneColor(risk.tone) : toneColor("muted");
  const left = scan
    ? `${scan.symbol} ${scan.score}/100`
    : input.state === "unscanned"
      ? "TrueInk Unscanned"
      : input.state === "ratelimited"
        ? "TrueInk Rate limited"
        : "TrueInk Unavailable";
  const right = risk
    ? risk.label
    : input.state === "unscanned"
      ? "Unscanned"
      : input.state === "ratelimited"
        ? "Rate limited"
        : "Unavailable";
  const width = Math.max(248, 28 + left.length * 8 + right.length * 8);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" role="img" aria-label="${escapeXml(`${left} ${right}`)}">
  <rect width="${width}" height="28" fill="#09090f"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="27" fill="none" stroke="#2a2a3a"/>
  <rect x="0" y="0" width="4" height="28" fill="#7132f5"/>
  <text x="14" y="18" fill="#f5f4f0" font-family="JetBrains Mono, ui-monospace, monospace" font-size="12">${escapeXml(left)}</text>
  <text x="${width - 10}" y="18" text-anchor="end" fill="${color}" font-family="JetBrains Mono, ui-monospace, monospace" font-size="11">${escapeXml(right)}</text>
</svg>`;
}
