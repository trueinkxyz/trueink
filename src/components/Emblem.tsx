export function Emblem({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="3" y="3" width="58" height="58" fill="none" stroke="#7a5cff" strokeWidth="1.5" />
      <path d="M32 10c8 10 14 16 14 26a14 14 0 1 1-28 0c0-10 6-16 14-26z" fill="#f3ead7" />
      <path d="M32 18c4 6 8 10 8 16a8 8 0 1 1-16 0c0-6 4-10 8-16z" fill="#100e0c" />
      <circle cx="32" cy="36" r="2.2" fill="#7a5cff" />
    </svg>
  );
}

export function ScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  // Upper semicircle: score 0 points left, 50 points up, 100 points right.
  const rad = Math.PI + (clamped / 100) * Math.PI;
  const x = 110 + Math.cos(rad) * 54;
  const y = 112 + Math.sin(rad) * 54;
  return (
    <svg viewBox="0 0 220 168" width="220" height="168" role="img" aria-label={`Builder Score ${clamped}`}>
      <path d="M28 112 A82 82 0 0 1 192 112" fill="none" stroke="#2a241e" strokeWidth="10" />
      <path d="M28 112 A82 82 0 0 1 192 112" fill="none" stroke="#7a5cff" strokeWidth="10" strokeDasharray={`${(clamped / 100) * 258} 258`} />
      <line x1="110" y1="112" x2={x} y2={y} stroke="#f3ead7" strokeWidth="2" />
      <circle cx="110" cy="112" r="4" fill="#7a5cff" />
      <text x="110" y="84" textAnchor="middle" fill="#f3ead7" fontFamily="Georgia, serif" fontSize="36">{clamped}</text>
      <text x="110" y="154" textAnchor="middle" fill="#cbbfa6" fontSize="11" letterSpacing="1.5">BUILDER SCORE</text>
    </svg>
  );
}
