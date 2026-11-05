'use client';

import Icon from '@/components/ui/Icon';

// The thinking time you can see (Jack, 2026-10-15: cards "move on before you
// can speak"). A ring around the mic drains over the thinking time and stops
// the moment they start talking; with no limit ("wait for me") it stays full.
// The drain is a CSS animation on the arc, which restarts each time the arc
// mounts, so there's no timer or state here. While it listens, a tap on it
// means "I'm done talking" (Jack, 2026-11-05).

export default function Ring({
  ms,
  running,
  speaking,
  size = 112,
  onDone,
}: {
  /** Thinking time; null waits. */
  ms: number | null;
  /** Counting down (listening, nothing said yet). */
  running: boolean;
  speaking: boolean;
  size?: number;
  /** Ends the answer now; the mic is a button only while it listens. */
  onDone?: () => void;
}) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const draining = running && ms !== null;
  const arc = {
    cx: size / 2,
    cy: size / 2,
    r,
    fill: 'none',
    strokeWidth: 4,
    strokeLinecap: 'round' as const,
    strokeDasharray: c,
  };
  const Shell = onDone ? 'button' : 'div';
  return (
    <Shell
      {...(onDone
        ? { type: 'button' as const, onClick: onDone, 'aria-label': 'Done talking' }
        : {})}
      className="relative flex items-center justify-center rounded-full"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--line)"
          strokeWidth={4}
        />
        {draining ? (
          <circle
            key="draining"
            {...arc}
            stroke="var(--accent)"
            style={{
              ['--ring' as string]: `${c}px`,
              animation: `ring-drain ${ms}ms linear forwards`,
            }}
          />
        ) : (
          <circle
            key="full"
            {...arc}
            stroke={speaking ? 'var(--rec)' : 'var(--accent)'}
            strokeDashoffset={0}
          />
        )}
      </svg>
      <div
        className={`flex items-center justify-center rounded-full transition-all duration-150 ${
          speaking ? 'scale-105 bg-rec text-white' : 'bg-rec/80 text-white'
        }`}
        style={{ width: size - 24, height: size - 24 }}
      >
        <Icon name="mic" size={34} />
      </div>
    </Shell>
  );
}
