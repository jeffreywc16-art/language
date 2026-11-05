// The opening's sky (components/ui/DragonFlight.tsx): a soft bank of puffy
// clouds over the name, a few strays above and below, and stars that only
// show at night. The bank parts like curtains: clouds left of the middle
// drift off to the left, the rest to the right (Jack, 2026-11-04: "parting
// left and right slowly", not up and down).

export type Cloud = { x: number; y: number; w: number; back: boolean };
export type Star = { x: number; y: number; r: number; delay: number };

/** Three overlapping rows across the middle, wide enough to hide the name, plus strays. */
export function cloudBank(w: number, h: number, nameY: number): Cloud[] {
  const cw = Math.max(190, Math.min(w * 0.55, h * 0.6, 600));
  const ch = cw * 0.55;
  const step = cw * 0.5;
  const cols = Math.ceil(w / step) + 1;
  const bank: Cloud[] = [];
  for (let i = 0; i < cols; i++) {
    const x = -cw * 0.35 + i * step;
    bank.push({ x: x + step * 0.5, y: nameY - ch * 0.95, w: cw * 0.9, back: true });
    bank.push({ x: x + step * 0.25, y: nameY - ch * 0.08, w: cw * 0.9, back: true });
    bank.push({ x, y: nameY - ch * 0.5 + (i % 2) * ch * 0.08, w: cw, back: false });
  }
  bank.push({ x: w * 0.58, y: h * 0.1, w: cw * 0.7, back: true });
  bank.push({ x: -cw * 0.15, y: h * 0.2, w: cw * 0.6, back: false });
  bank.push({ x: w * 0.05, y: h * 0.74, w: cw * 0.75, back: true });
  bank.push({ x: w * 0.62, y: h * 0.82, w: cw * 0.65, back: false });
  // The back row first, so the front row is drawn over it.
  return [...bank.filter((c) => c.back), ...bank.filter((c) => !c.back)];
}

/** The sky's hem: a row of clouds along its bottom edge that stays put, so
    when the sky lifts away it rolls up as clouds, not a straight line. */
export function cloudHem(w: number, h: number): Cloud[] {
  const cw = Math.max(170, Math.min(w * 0.42, 420));
  const step = cw * 0.55;
  return Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => ({
    x: -cw * 0.2 + i * step,
    y: h - cw * 0.55 * (0.62 + (i % 2) * 0.1),
    w: cw,
    back: false,
  }));
}

/** A scatter of small stars, the same every time (no randomness to flicker between renders). */
export function starField(w: number, h: number): Star[] {
  return Array.from({ length: 28 }, (_, i) => ({
    x: ((i * 0.618034) % 1) * w,
    y: ((i * 0.381966 + 0.05) % 1) * h * 0.9,
    r: 1 + (i % 3) * 0.6,
    delay: (i % 7) * 260,
  }));
}

/** One cloud: three puffs on a flat base, with a softer shade along the bottom. */
export function CloudShape({ width, back }: { width: number; back: boolean }) {
  return (
    <svg
      viewBox="0 0 200 110"
      width={width}
      height={width * 0.55}
      className={back ? 'opening-cloud-back' : undefined}
      aria-hidden
    >
      <g fill="var(--cloud-shade)">
        <circle cx="52" cy="74" r="36" />
        <circle cx="100" cy="58" r="48" />
        <circle cx="150" cy="72" r="36" />
        <rect x="20" y="70" width="162" height="38" rx="19" />
      </g>
      <g fill="var(--cloud)">
        <circle cx="52" cy="68" r="34" />
        <circle cx="100" cy="52" r="46" />
        <circle cx="150" cy="66" r="34" />
        <rect x="20" y="64" width="162" height="36" rx="18" />
      </g>
    </svg>
  );
}

/** A four-pointed sparkle, gold. */
export function Sparkle({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden>
      <path
        d="M10 0 Q11.4 8.6 20 10 Q11.4 11.4 10 20 Q8.6 11.4 0 10 Q8.6 8.6 10 0 Z"
        fill="#ffd66e"
      />
    </svg>
  );
}
