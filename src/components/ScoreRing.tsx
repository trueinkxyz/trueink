import { riskLabel } from "@/lib/report-view";

export function ScoreRing({ score, size = 92 }: { score: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = riskLabel(clamped).tone;
  const radius = 34;
  const circ = 2 * Math.PI * radius;
  const color = tone === "good" ? "#3dbe7a" : tone === "warn" ? "#d6b15a" : "#e06a6a";
  return (
    <svg className="score-ring" width={size} height={size} viewBox="0 0 92 92" role="img" aria-label={`Builder Score ${clamped}`}>
      <circle cx="46" cy="46" r={radius} fill="none" stroke="#1b1b28" strokeWidth="6" />
      <circle
        cx="46"
        cy="46"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeDasharray={`${(clamped / 100) * circ} ${circ}`}
        strokeLinecap="butt"
        transform="rotate(-90 46 46)"
      />
      <text x="46" y="51" textAnchor="middle" fill="#f5f4f0" fontFamily="JetBrains Mono, monospace" fontSize="18">{clamped}</text>
    </svg>
  );
}
