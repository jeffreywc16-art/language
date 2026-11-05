// The opening's sky (components/ui/DragonFlight.tsx): a bank of flat, puffy
// clouds over the name, laid out to cover the middle of any screen. The top
// row parts upward and the bottom row downward as the dragon passes each one.

export type Cloud = { x: number; y: number; w: number; up: boolean };

/** Two overlapping rows across the middle, wide enough to hide the name, plus a few strays. */
export function cloudBank(w: number, h: number, nameY: number): Cloud[] {
  const cw = Math.max(170, w * 0.52);
  const cols = Math.ceil(w / (cw * 0.55)) + 1;
  const bank: Cloud[] = [];
  for (let i = 0; i < cols; i++) {
    const x = -cw * 0.3 + i * cw * 0.55;
    bank.push({ x, y: nameY - cw * 0.42 + (i % 2) * 8, w: cw, up: true });
    bank.push({ x: x + cw * 0.27, y: nameY - cw * 0.08 + (i % 2) * 10, w: cw, up: false });
  }
  bank.push({ x: w * 0.55, y: h * 0.12, w: cw * 0.7, up: true });
  bank.push({ x: -cw * 0.2, y: h * 0.22, w: cw * 0.6, up: true });
  bank.push({ x: w * 0.1, y: h * 0.72, w: cw * 0.75, up: false });
  bank.push({ x: w * 0.6, y: h * 0.8, w: cw * 0.65, up: false });
  return bank;
}

/** One cloud: three puffs on a flat base, with a softer shade along the bottom. */
export function CloudShape({ width }: { width: number }) {
  return (
    <svg viewBox="0 0 200 110" width={width} height={width * 0.55} aria-hidden>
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
