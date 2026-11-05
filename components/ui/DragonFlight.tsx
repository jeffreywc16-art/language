'use client';

import { useEffect, useRef, useState } from 'react';
import Dragon, { type Mood } from '@/components/ui/Dragon';

// The dragon's hello when the app opens (Jack, 2026-11-04: "animations of
// this dragon flying around ... when the app loads"). It swoops in from the
// bottom left, loops the loop, hovers to wave, then lands on its perch: the
// dragon a screen shows (Dragon with `perch`), hidden until it arrives, so the
// one on screen is the one that flew in. A screen without a perch sees it zip
// off the top right instead. It flies over the page, never in the way of a
// tap, once per visit (sessionStorage: moving between screens or a refresh
// doesn't replay it). Reduced motion: no flight; the perched dragon just sits.

const FLOWN = 'blethery-flown';

type Point = { x: number; y: number; r: number; s: number };
type Leg = { ms: number; ease: (t: number) => number; at: (t: number) => Point; mood: Mood };
type Perch = { x: number; y: number };

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 2.4;
// Past the end and back, for touching down.
const easeBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function cubic(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/** The whole flight, sized to this screen. Positions are the dragon's centre. */
function legs(w: number, h: number, size: number, perch: Perch | null): Leg[] {
  const loopR = Math.min(w, h) * 0.17;
  const loopX = w * 0.42;
  const loopY = h * 0.56;
  const hover = perch ? { x: perch.x, y: perch.y - size * 0.45 } : { x: w / 2, y: h * 0.34 };
  // Banking: lean into the direction of travel, never past a gentle tilt.
  const bank = (dx: number, dy: number) =>
    Math.max(-28, Math.min(28, (Math.atan2(dy, dx) * 180) / Math.PI / 2.4));
  const sx = (t: number) => cubic(-size, w * 0.05, w * 0.2, loopX, t);
  const sy = (t: number) => cubic(h + size, h * 0.85, loopY + loopR * 1.5, loopY + loopR, t);
  const arrive: Leg = perch
    ? {
        ms: 420,
        ease: easeBack,
        at: (t) => ({ x: perch.x, y: lerp(hover.y, perch.y, t), r: 0, s: 1 }),
        mood: 'idle',
      }
    : {
        ms: 700,
        ease: easeIn,
        at: (t) => ({
          x: cubic(hover.x, hover.x + w * 0.05, w * 0.85, w + size, t),
          y: cubic(hover.y, hover.y + 30, h * 0.15, -size, t),
          r: lerp(0, 24, Math.min(1, t * 3)),
          s: lerp(1, 0.7, t),
        }),
        mood: 'fly',
      };
  return [
    {
      ms: 950,
      ease: easeOut,
      at: (t) => {
        const n = Math.min(1, t + 0.02);
        return {
          x: sx(t),
          y: sy(t),
          r: bank(sx(n) - sx(t), sy(n) - sy(t)),
          s: lerp(0.6, 0.85, t),
        };
      },
      mood: 'fly',
    },
    {
      // A full loop, from its bottom turning upward, the dragon tumbling with it.
      ms: 950,
      ease: easeInOut,
      at: (t) => {
        const a = Math.PI / 2 - t * Math.PI * 2;
        return {
          x: loopX + Math.cos(a) * loopR,
          y: loopY + Math.sin(a) * loopR,
          r: -t * 360,
          s: 0.85,
        };
      },
      mood: 'fly',
    },
    {
      ms: 650,
      ease: easeInOut,
      at: (t) => ({
        x: lerp(loopX, hover.x, t),
        y: lerp(loopY + loopR, hover.y, t) - Math.sin(t * Math.PI) * 30,
        r: Math.sin(t * Math.PI) * 12,
        s: lerp(0.85, 1, t),
      }),
      mood: 'fly',
    },
    {
      ms: 1000,
      ease: (t) => t,
      at: (t) => ({ x: hover.x, y: hover.y + Math.sin(t * Math.PI * 2) * 5, r: 0, s: 1 }),
      mood: 'wave',
    },
    arrive,
  ];
}

function flown(): boolean {
  try {
    return !!sessionStorage.getItem(FLOWN);
  } catch {
    return false;
  }
}
function markFlown() {
  try {
    sessionStorage.setItem(FLOWN, '1');
  } catch {}
}

type Flight = { size: number; perch: DOMRect | null };

export default function DragonFlight() {
  const [flight, setFlight] = useState<Flight | null>(null);
  const [mood, setMood] = useState<Mood>('fly');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (flown()) return;
    // It counts as flown only once it takes off (a cancelled start doesn't).
    const raf = requestAnimationFrame(() => {
      markFlown();
      const perch = document.querySelector('[data-dragon-perch]')?.getBoundingClientRect() ?? null;
      const size = perch
        ? perch.width
        : Math.round(Math.min(150, Math.max(96, window.innerWidth * 0.3)));
      setFlight({ size, perch });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!flight || !el) return;
    const { size, perch } = flight;
    const plan = legs(
      window.innerWidth,
      window.innerHeight,
      size,
      perch ? { x: perch.left + perch.width / 2, y: perch.top + perch.height / 2 } : null,
    );
    // The perched dragon hides while its twin flies (globals.css), by a mark
    // on <html>, so nothing React rendered is touched.
    document.documentElement.dataset.dragonFlying = '';
    const total = plan.reduce((sum, l) => sum + l.ms, 0);
    // Sampled finely enough that straight lines between samples read as curves.
    const frames: Keyframe[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    let start = 0;
    for (const leg of plan) {
      const steps = Math.ceil(leg.ms / 30);
      for (let i = 0; i <= steps; i++) {
        const p = leg.at(leg.ease(i / steps));
        frames.push({
          offset: (start + (leg.ms * i) / steps) / total,
          transform: `translate(${p.x - size / 2}px, ${p.y - size / 2}px) rotate(${p.r}deg) scale(${p.s})`,
        });
      }
      timers.push(setTimeout(() => setMood(leg.mood), start));
      start += leg.ms;
    }
    const land = () => delete document.documentElement.dataset.dragonFlying;
    const anim = el.animate(frames, { duration: total, fill: 'both' });
    anim.onfinish = () => {
      land();
      setFlight(null);
    };
    return () => {
      anim.cancel();
      timers.forEach(clearTimeout);
      land();
    };
  }, [flight]);

  if (!flight) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={ref} className="absolute top-0 left-0 will-change-transform">
        <Dragon mood={mood} size={flight.size} />
      </div>
    </div>
  );
}
