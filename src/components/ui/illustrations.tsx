/**
 * Flat, solid-colour illustrations drawn with theme tokens, so they follow every theme.
 * All are decorative (aria-hidden); the text next to them carries the meaning.
 */
const svgProps = { viewBox: '0 0 240 160', 'aria-hidden': true, focusable: false } as const;

/** Dashboard hero: coloured steps climbing to a flag (the "level up" chevrons ride on each step). */
export function HeroIllustration({ className = '' }: { className?: string }) {
  const steps = [
    { x: 40, y: 112, fill: 'fill-info' },
    { x: 80, y: 92, fill: 'fill-insight' },
    { x: 120, y: 72, fill: 'fill-warning' },
    { x: 160, y: 48, fill: 'fill-special' },
  ];
  return (
    <svg {...svgProps} className={className}>
      <circle cx="168" cy="72" r="62" className="fill-accent-soft" />
      <circle cx="44" cy="44" r="16" className="fill-warning-soft" />
      <rect x="20" y="136" width="200" height="6" rx="3" className="fill-line" />
      {steps.map((s) => (
        <g key={s.x}>
          <rect x={s.x} y={s.y} width="36" height={136 - s.y} rx="7" className={s.fill} />
          <path d={`M${s.x + 11} ${s.y + 16} l7 -7 l7 7`} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-surface" />
        </g>
      ))}
      <path d="M178 48V14" strokeWidth="3" strokeLinecap="round" className="stroke-fg" />
      <path d="M178 14h26l-7 7.5 7 7.5h-26z" className="fill-success" />
      <circle cx="66" cy="78" r="4" className="fill-accent" />
      <circle cx="112" cy="44" r="3" className="fill-info" />
      <circle cx="220" cy="96" r="4" className="fill-insight" />
    </svg>
  );
}

export function SearchIllustration({ className = '' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="120" cy="82" r="62" className="fill-info-soft" />
      <rect x="52" y="44" width="104" height="72" rx="12" strokeWidth="2" className="fill-surface stroke-line" />
      <rect x="66" y="60" width="52" height="8" rx="4" className="fill-subtle" />
      <rect x="66" y="76" width="76" height="6" rx="3" className="fill-subtle" />
      <rect x="66" y="90" width="60" height="6" rx="3" className="fill-subtle" />
      <circle cx="160" cy="84" r="24" strokeWidth="8" className="fill-surface stroke-info" />
      <path d="M177 101l20 20" strokeWidth="10" strokeLinecap="round" className="stroke-info" />
      <circle cx="40" cy="40" r="5" className="fill-warning" />
      <circle cx="206" cy="46" r="4" className="fill-special" />
    </svg>
  );
}

export function BookmarksIllustration({ className = '' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="120" cy="82" r="62" className="fill-special-soft" />
      <rect x="66" y="40" width="96" height="86" rx="12" strokeWidth="2" transform="rotate(-8 114 83)" className="fill-subtle stroke-line" />
      <rect x="78" y="36" width="96" height="86" rx="12" strokeWidth="2" className="fill-surface stroke-line" />
      <rect x="92" y="58" width="44" height="7" rx="3.5" className="fill-subtle" />
      <rect x="92" y="74" width="62" height="6" rx="3" className="fill-subtle" />
      <rect x="92" y="88" width="50" height="6" rx="3" className="fill-subtle" />
      <path d="M146 28h24v50l-12-9-12 9z" className="fill-special" />
      <circle cx="46" cy="52" r="5" className="fill-info" />
      <circle cx="204" cy="112" r="5" className="fill-warning" />
    </svg>
  );
}

export function NotesIllustration({ className = '' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="120" cy="82" r="62" className="fill-accent-soft" />
      <rect x="70" y="30" width="92" height="104" rx="12" strokeWidth="2" className="fill-surface stroke-line" />
      <rect x="70" y="30" width="92" height="18" rx="9" className="fill-accent" />
      {[62, 78, 94, 110].map((y, i) => (
        <rect key={y} x="84" y={y} width={i === 3 ? 38 : 64} height="6" rx="3" className="fill-subtle" />
      ))}
      <g transform="rotate(40 168 92)">
        <rect x="160" y="52" width="16" height="64" rx="3" className="fill-warning" />
        <path d="M160 116h16l-8 16z" className="fill-fg-soft" />
      </g>
      <circle cx="44" cy="110" r="5" className="fill-insight" />
    </svg>
  );
}

export function NotFoundIllustration({ className = '' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="120" cy="80" r="64" className="fill-accent-soft" />
      <rect x="20" y="138" width="200" height="6" rx="3" className="fill-line" />
      <rect x="114" y="40" width="10" height="98" rx="4" className="fill-muted" />
      <path d="M124 48h56l12 11-12 11h-56z" className="fill-info" />
      <path d="M114 80H60l-12 11 12 11h54z" className="fill-warning" />
      <path d="M150 59h18M70 91h18" strokeWidth="4" strokeLinecap="round" className="stroke-surface" />
      <text x="120" y="30" textAnchor="middle" fontSize="26" fontWeight="800" className="fill-accent font-display">
        404
      </text>
    </svg>
  );
}

/** Celebration: a trophy among confetti, for finished sessions and paths. */
export function SuccessIllustration({ className = '' }: { className?: string }) {
  return (
    <svg {...svgProps} className={className}>
      <circle cx="120" cy="80" r="62" className="fill-success-soft" />
      <path d="M92 36h56v28a28 28 0 0 1-56 0z" className="fill-warning" />
      <path d="M92 44h-12a12 12 0 0 0 12 20M148 44h12a12 12 0 0 1-12 20" fill="none" strokeWidth="6" className="stroke-warning" />
      <rect x="114" y="90" width="12" height="18" className="fill-warning" />
      <rect x="96" y="108" width="48" height="14" rx="5" className="fill-special" />
      <path d="m120 46 4 8 9 1.3-6.5 6.3 1.5 8.9-8-4.2-8 4.2 1.5-8.9-6.5-6.3 9-1.3z" className="fill-surface" />
      <rect x="54" y="40" width="8" height="12" rx="2" transform="rotate(-20 58 46)" className="fill-info" />
      <rect x="176" y="34" width="8" height="12" rx="2" transform="rotate(25 180 40)" className="fill-accent" />
      <rect x="186" y="96" width="8" height="12" rx="2" transform="rotate(-35 190 102)" className="fill-insight" />
      <rect x="48" y="100" width="8" height="12" rx="2" transform="rotate(30 52 106)" className="fill-success" />
      <circle cx="74" cy="72" r="4" className="fill-special" />
      <circle cx="168" cy="70" r="4" className="fill-danger" />
    </svg>
  );
}
