// Little phone drawings for the install steps: just enough of the browser to
// show where to tap, with the spot ringed in the accent colour. Drawn, not
// screenshots, so they stay crisp and work by day and by night.

const W = 120;
const H = 200;

/** A ring around the place to tap. */
export function Tap({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <rect
      x={x - 3}
      y={y - 3}
      width={w + 6}
      height={h + 6}
      rx={7}
      fill="none"
      stroke="var(--accent)"
      strokeWidth={2.5}
      className="install-pulse"
    />
  );
}

/** The phone outline with whatever is drawn inside it. */
export function Phone({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <rect
        x={1}
        y={1}
        width={W - 2}
        height={H - 2}
        rx={16}
        fill="var(--card)"
        stroke="var(--line)"
        strokeWidth={2}
      />
      <rect x={45} y={7} width={30} height={5} rx={2.5} fill="var(--line)" />
      {children}
    </svg>
  );
}

/** Grey lines standing in for a page's text. */
export const Lines = ({ from = 30, to = 140 }: { from?: number; to?: number }) => (
  <g fill="var(--sunk)">
    {Array.from({ length: Math.floor((to - from) / 14) }, (_, i) => (
      <rect key={i} x={14} y={from + i * 14} width={i % 3 === 2 ? 60 : 92} height={6} rx={3} />
    ))}
  </g>
);

const ink = {
  fill: 'none',
  stroke: 'var(--ink-soft)',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const ShareGlyph = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} {...ink}>
    <path d="M3.5 6.5H2.5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1 M7 1v8 M4.5 3.5 7 1l2.5 2.5" />
  </g>
);

export const DotsGlyph = ({ x, y }: { x: number; y: number }) => (
  <g fill="var(--ink-soft)">
    {[0, 6, 12].map((d) => (
      <circle key={d} cx={x + d} cy={y} r={1.6} />
    ))}
  </g>
);

export const KebabGlyph = ({ x, y }: { x: number; y: number }) => (
  <g fill="var(--ink-soft)">
    {[0, 5, 10].map((d) => (
      <circle key={d} cx={x} cy={y + d} r={1.6} />
    ))}
  </g>
);

export const PlusSquare = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} {...ink}>
    <rect x={0} y={0} width={11} height={11} rx={2.5} />
    <path d="M5.5 3v5 M3 5.5h5" />
  </g>
);

/** A sheet of menu rows, one of them the one to tap. */
export function Sheet({ rows, pick, top = 92 }: { rows: string[]; pick: number; top?: number }) {
  return (
    <g>
      <rect
        x={6}
        y={top}
        width={W - 12}
        height={H - top - 8}
        rx={10}
        fill="var(--paper)"
        stroke="var(--line)"
      />
      {rows.map((r, i) => (
        <g key={r}>
          <text
            x={16}
            y={top + 18 + i * 18}
            fontSize={8.5}
            fill={i === pick ? 'var(--ink)' : 'var(--ink-faint)'}
            fontFamily="system-ui, sans-serif"
          >
            {r}
          </text>
          {i === pick && <Tap x={10} y={top + 8 + i * 18} w={W - 20} h={13} />}
        </g>
      ))}
    </g>
  );
}

/** The app's icon, landing on the home screen: the bird from make-icons. */
export const HomeIcon = ({ x, y }: { x: number; y: number }) => (
  <g>
    <g transform={`translate(${x} ${y}) scale(${22 / 512})`}>
      <rect width={512} height={512} rx={112} fill="var(--accent)" />
      <g fill="var(--paper)">
        <circle cx={282} cy={276} r={136} />
        <path d="M156 226 76 236 150 262Z M150 290 84 300 160 318Z" />
      </g>
      <circle cx={236} cy={236} r={22} fill="var(--accent)" />
    </g>
    <text
      x={x + 11}
      y={y + 31}
      fontSize={6.5}
      textAnchor="middle"
      fill="var(--ink-soft)"
      fontFamily="system-ui, sans-serif"
    >
      Blethery
    </text>
  </g>
);

export const PHONE = { W, H };
