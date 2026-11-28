/** Solid palette colours only. */
const COLOURS = ['--accent', '--info', '--success', '--warning', '--special', '--insight'];
const PIECES = 28;
const LIFETIME_MS = 1000;

/**
 * A short celebratory burst from an element (e.g. the "Learned" button). Pieces animate only transform and
 * opacity, then remove themselves. Does nothing for people who prefer reduced motion.
 */
export function confettiFrom(el: Element | null) {
  if (!el || typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const rect = el.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const pieces: HTMLElement[] = [];
  for (let i = 0; i < PIECES; i++) {
    const angle = (Math.PI * 2 * i) / PIECES + Math.random() * 0.4;
    const distance = 60 + Math.random() * 90;
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.setAttribute('aria-hidden', 'true');
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    piece.style.backgroundColor = `var(${COLOURS[i % COLOURS.length]})`;
    piece.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    // Pieces drift down a little as they fly out.
    piece.style.setProperty('--dy', `${Math.sin(angle) * distance + 40}px`);
    piece.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 270)}deg`);
    pieces.push(piece);
  }
  document.body.append(...pieces);
  setTimeout(() => pieces.forEach((p) => p.remove()), LIFETIME_MS);
}
