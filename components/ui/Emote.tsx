'use client';

import { useEffect, useRef, useState } from 'react';
import Dragon, { type Mood } from '@/components/ui/Dragon';
import type { Feeling } from '@/lib/talk/feelings';

// The dragon showing a feeling, now and then (Jack, 2026-11-05: "not
// constantly, just like now and then ... so it feels like a treat when the
// dragon runs across the screen"). The conversation and the cards say how a
// moment feels; maybeEmote() decides whether the dragon shows up for it: never
// for calm, never twice within a few turns, and only half the time even then.
// The layer plays one short scene along the bottom of the screen and is gone:
//
//   happy      hops across, grinning
//   excited    flies in from the right, loops, and off to the left
//   sad        shuffles in, droops a moment, shuffles away
//   surprised  pops up from the bottom edge, jumps, drops back
//   cross      stomps in, shakes, stomps off
//
// It never takes a tap. Reduced motion: no scenes.

type Scene = { feeling: Feeling; id: number };
type Point = { x: number; y: number; r: number; s: number };

const GAP = 4;
let since = GAP;
let show: ((s: Scene) => void) | null = null;

/** The moment's feeling: show the dragon for it, sometimes. */
export function maybeEmote(feeling: Feeling) {
  since++;
  if (feeling === 'calm' || since < GAP || Math.random() > 0.5) return;
  since = 0;
  show?.({ feeling, id: Date.now() });
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Where the dragon is through a scene (t from 0 to 1), on this screen. */
function path(
  feeling: Feeling,
  w: number,
  base: number,
  size: number,
): {
  ms: number;
  mood: Mood;
  at: (t: number) => Point;
} {
  const off = size;
  if (feeling === 'happy')
    return {
      ms: 2600,
      mood: 'idle',
      at: (t) => ({
        x: lerp(-off, w + off, t),
        y: base - Math.abs(Math.sin(t * Math.PI * 4)) * size * 0.55,
        r: Math.sin(t * Math.PI * 8) * 6,
        s: 1,
      }),
    };
  if (feeling === 'excited')
    return {
      ms: 2600,
      mood: 'fly',
      at: (t) => {
        const r = size * 0.9;
        if (t < 0.35) {
          const u = t / 0.35;
          return { x: lerp(w + off, w * 0.55, u), y: base - size * 1.6, r: -12, s: 1 };
        }
        if (t < 0.7) {
          const a = ((t - 0.35) / 0.35) * Math.PI * 2;
          return {
            x: w * 0.55 - Math.sin(a) * r,
            y: base - size * 1.6 - (1 - Math.cos(a)) * r,
            r: -((t - 0.35) / 0.35) * 360,
            s: 1,
          };
        }
        const u = (t - 0.7) / 0.3;
        return { x: lerp(w * 0.55, -off, u), y: base - size * 1.6 - u * size, r: -12, s: 1 };
      },
    };
  if (feeling === 'sad')
    return {
      ms: 4200,
      mood: 'walk',
      at: (t) => {
        const stop = w * 0.28;
        const x =
          t < 0.35
            ? lerp(-off, stop, ease(t / 0.35))
            : t < 0.7
              ? stop
              : lerp(stop, -off, ease((t - 0.7) / 0.3));
        const droop = t > 0.35 && t < 0.7 ? Math.sin(((t - 0.35) / 0.35) * Math.PI) : 0;
        return { x, y: base + droop * size * 0.06, r: 0, s: 1 - droop * 0.05 };
      },
    };
  if (feeling === 'surprised')
    return {
      ms: 1900,
      mood: 'idle',
      at: (t) => {
        const x = w * 0.78;
        if (t < 0.25) return { x, y: lerp(base + size * 1.2, base, ease(t / 0.25)), r: 0, s: 1 };
        if (t < 0.65)
          return {
            x,
            y: base - Math.sin(((t - 0.25) / 0.4) * Math.PI) * size * 0.7,
            r: 0,
            s: 1.08,
          };
        return { x, y: lerp(base, base + size * 1.2, ease((t - 0.65) / 0.35)), r: 0, s: 1 };
      },
    };
  // cross
  return {
    ms: 3400,
    mood: 'walk',
    at: (t) => {
      const stop = w * 0.7;
      const x =
        t < 0.3
          ? lerp(w + off, stop, ease(t / 0.3))
          : t < 0.7
            ? stop
            : lerp(stop, w + off, ease((t - 0.7) / 0.3));
      const shake = t > 0.3 && t < 0.7 ? Math.sin(t * 90) * 4 : 0;
      return { x: x + shake, y: base - Math.abs(Math.sin(t * Math.PI * 10)) * 6, r: shake, s: 1 };
    },
  };
}

export function EmoteLayer() {
  const [scene, setScene] = useState<Scene | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const size = 96;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    show = setScene;
    // Development only: window.emote('sad') plays a scene, to check them by eye.
    if (process.env.NODE_ENV === 'development')
      Object.assign(window, { emote: (feeling: Feeling) => setScene({ feeling, id: Date.now() }) });
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!scene || !el) return;
    // Along the bottom, above the mic.
    const base = window.innerHeight - 190;
    const { ms, at } = path(scene.feeling, window.innerWidth, base, size);
    const frames: Keyframe[] = [];
    const steps = Math.ceil(ms / 30);
    for (let i = 0; i <= steps; i++) {
      const p = at(i / steps);
      frames.push({
        offset: i / steps,
        transform: `translate(${p.x - size / 2}px, ${p.y - size / 2}px) rotate(${p.r}deg) scale(${p.s})`,
      });
    }
    const anim = el.animate(frames, { duration: ms, fill: 'both' });
    anim.onfinish = () => setScene(null);
    return () => anim.cancel();
  }, [scene]);

  if (!scene) return null;
  const mood = path(scene.feeling, 0, 0, size).mood;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div ref={ref} className="absolute top-0 left-0 will-change-transform">
        <Dragon mood={mood} face={scene.feeling} size={size} />
      </div>
    </div>
  );
}
