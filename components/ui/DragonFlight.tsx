'use client';

import { useEffect, useRef, useState } from 'react';
import Dragon, { type Mood } from '@/components/ui/Dragon';
import { CloudShape, Sparkle, cloudBank, cloudHem, starField } from '@/components/ui/Clouds';
import { brand } from '@/lib/brand';

// The opening (Jack, 2026-11-04: "animations of this dragon flying around
// when the app loads", then "the clouds parting as the dragon flies across and
// reveals the name", then "parting left and right slowly" and "a little bit
// more magical"). The app opens on a storybook sky with the name hidden in a
// bank of clouds. The dragon flies across, leaving a trail of gold sparkles;
// as it reaches the middle the clouds slide apart to either side like
// curtains, and the name settles into view. The dragon swings back to wave
// above it, then the sky lifts away while the dragon drops onto its perch
// (the Dragon a screen shows with `perch`, hidden until it arrives, so the one
// on screen is the one that flew in); a screen without a perch sees it zip off
// the top right. Everything is sized to the screen, so a computer gets as big
// an opening as a phone. Once per visit (sessionStorage), so moving between
// screens or a refresh doesn't replay it. Reduced motion: no opening at all.

const FLOWN = 'blethery-flown';
const LIFT_MS = 800;
const PART_MS = 2200;
const SPARKLE_EVERY_MS = 110;

type Point = { x: number; y: number; r: number; s: number };
type Leg = { ms: number; ease: (t: number) => number; at: (t: number) => Point; mood: Mood };
type Perch = { x: number; y: number; scale: number };
type Spark = { x: number; y: number; at: number; size: number; drift: number };

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeIn = (t: number) => t ** 2.4;
// Past the end and back, for touching down.
const easeBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function cubic(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}
// Banking: lean into the direction of travel, never past a gentle tilt.
const bank = (dx: number, dy: number) =>
  Math.max(-24, Math.min(24, (Math.atan2(dy, dx) * 180) / Math.PI / 2.4));

/** The flight, sized to this screen. Positions are the dragon's centre. */
function legs(w: number, h: number, size: number, nameY: number, perch: Perch | null): Leg[] {
  const turnX = w * 0.82;
  const hover = { x: w / 2, y: nameY - size * 1.05 };
  const cx = (t: number) => lerp(-size, turnX, t);
  const cy = (t: number) => nameY - size * 0.15 + Math.sin(t * Math.PI * 2) * size * 0.08;
  const bx = (t: number) => cubic(turnX, w + size * 0.1, w * 0.72, hover.x, t);
  const by = (t: number) => cubic(cy(1), cy(1) - size * 0.7, hover.y - size * 0.4, hover.y, t);
  const arrive: Leg = perch
    ? {
        ms: LIFT_MS + 120,
        ease: (t) => t,
        at: (t) => ({
          x: lerp(hover.x, perch.x, easeInOut(t)),
          y: lerp(hover.y, perch.y, easeBack(t)),
          r: Math.sin(t * Math.PI) * 8,
          s: lerp(1, perch.scale, easeInOut(t)),
        }),
        mood: 'fly',
      }
    : {
        ms: LIFT_MS,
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
      // Across the sky, bobbing on each wingbeat.
      ms: 1500,
      ease: (t) => t,
      at: (t) => {
        const n = Math.min(1, t + 0.02);
        return { x: cx(t), y: cy(t), r: bank(cx(n) - cx(t), cy(n) - cy(t)) + 6, s: 0.9 };
      },
      mood: 'fly',
    },
    {
      // Up and round, back over the name.
      ms: 750,
      ease: easeInOut,
      at: (t) => {
        const n = Math.min(1, t + 0.02);
        return { x: bx(t), y: by(t), r: bank(bx(n) - bx(t), by(n) - by(t)), s: lerp(0.9, 1, t) };
      },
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

/** Everything the opening needs, worked out once from the screen and the perch. */
function plan(w: number, h: number, perchBox: DOMRect | null) {
  const size = Math.round(Math.max(110, Math.min(Math.min(w, h) * 0.26, 240)));
  const nameY = h * 0.46;
  const perch = perchBox
    ? {
        x: perchBox.left + perchBox.width / 2,
        y: perchBox.top + perchBox.height / 2,
        scale: perchBox.width / size,
      }
    : null;
  const route = legs(w, h, size, nameY, perch);
  const total = route.reduce((sum, l) => sum + l.ms, 0);
  // Sampled finely enough that straight lines between samples read as curves.
  const frames: Keyframe[] = [];
  const moods: { at: number; mood: Mood }[] = [];
  const sparks: Spark[] = [];
  let start = 0;
  let middleAt = 0;
  for (const [k, leg] of route.entries()) {
    const steps = Math.ceil(leg.ms / 30);
    for (let i = 0; i <= steps; i++) {
      const p = leg.at(leg.ease(i / steps));
      const at = start + (leg.ms * i) / steps;
      frames.push({
        offset: at / total,
        transform: `translate(${p.x - size / 2}px, ${p.y - size / 2}px) rotate(${p.r}deg) scale(${p.s})`,
      });
      if (k === 0 && !middleAt && p.x >= w / 2) middleAt = at;
      // Gold dust shed behind it while it flies (not while it hovers or lands).
      if (k < 2 && at >= (sparks.length + 1) * SPARKLE_EVERY_MS) {
        const n = sparks.length;
        sparks.push({
          x: p.x - size * 0.3 + (n % 3) * size * 0.06,
          y: p.y + size * 0.15 + ((n * 7) % 5) * size * 0.04,
          at,
          size: size * (0.09 + (n % 3) * 0.035),
          drift: 14 + (n % 4) * 8,
        });
      }
    }
    moods.push({ at: start, mood: leg.mood });
    start += leg.ms;
  }
  return {
    w,
    h,
    size,
    nameY,
    total,
    frames,
    moods,
    sparks,
    partAt: middleAt - 250,
    liftAt: total - route[route.length - 1].ms,
    clouds: cloudBank(w, h, nameY),
    hem: cloudHem(w, h),
    stars: starField(w, h),
  };
}

type Opening = ReturnType<typeof plan>;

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

export default function DragonFlight() {
  const [show, setShow] = useState<Opening | null>(null);
  const [mood, setMood] = useState<Mood>('fly');
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (flown()) return;
    // It counts as flown only once it takes off (a cancelled start doesn't).
    const raf = requestAnimationFrame(() => {
      markFlown();
      const perch = document.querySelector('[data-dragon-perch]')?.getBoundingClientRect() ?? null;
      setShow(plan(window.innerWidth, window.innerHeight, perch));
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!show || !el) return;
    // The perched dragon hides while its twin flies (globals.css), by a mark
    // on <html>, so nothing React rendered is touched.
    document.documentElement.dataset.dragonFlying = '';
    const pick = <T extends Element>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const [dragon] = pick<HTMLElement>('[data-dragon]');
    const [sky] = pick<HTMLElement>('[data-sky]');
    const [name] = pick<HTMLElement>('[data-name]');
    const anims = [
      dragon.animate(show.frames, { duration: show.total, fill: 'both' }),
      // The name settles as the clouds open on it.
      name.animate(
        [
          { transform: 'translateY(-50%) translateY(10px) scale(0.94)' },
          { transform: 'translateY(-50%) scale(1)' },
        ],
        {
          delay: show.partAt + 300,
          duration: 1400,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        },
      ),
      // Each cloud slides off to its own side, the middle ones first.
      ...pick<HTMLElement>('[data-cloud]').map((c, j) => {
        const cloud = show.clouds[j];
        const centre = cloud.x + cloud.w / 2;
        const left = centre < show.w / 2;
        const away = left ? -(cloud.x + cloud.w + 40) : show.w - cloud.x + 40;
        return c.animate(
          [
            { transform: 'translate(0, 0)' },
            { transform: `translate(${away}px, ${(j % 3) * 6 - 6}px)` },
          ],
          {
            delay: show.partAt + (Math.abs(centre - show.w / 2) / (show.w / 2)) * 350,
            duration: PART_MS * (cloud.back ? 1.15 : 1),
            easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
            fill: 'both',
          },
        );
      }),
      ...pick<HTMLElement>('[data-spark]').map((s, j) =>
        s.animate(
          [
            { transform: 'translate(0, 0) scale(0) rotate(0deg)', opacity: 1 },
            {
              transform: `translate(0, ${show.sparks[j].drift * 0.3}px) scale(1) rotate(45deg)`,
              opacity: 1,
              offset: 0.3,
            },
            {
              transform: `translate(0, ${show.sparks[j].drift}px) scale(0) rotate(90deg)`,
              opacity: 0,
            },
          ],
          { delay: show.sparks[j].at, duration: 900, easing: 'ease-out', fill: 'both' },
        ),
      ),
      sky.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-105%)' }], {
        delay: show.liftAt,
        duration: LIFT_MS,
        easing: 'cubic-bezier(0.55, 0, 0.35, 1)',
        fill: 'both',
      }),
    ];
    const timers = show.moods.map((m) => setTimeout(() => setMood(m.mood), m.at));
    const land = () => delete document.documentElement.dataset.dragonFlying;
    anims[0].onfinish = () => {
      land();
      setShow(null);
    };
    return () => {
      anims.forEach((a) => a.cancel());
      timers.forEach(clearTimeout);
      land();
    };
  }, [show]);

  if (!show) return null;
  return (
    <div ref={root} aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {/* The sky takes taps while it covers the screen, so none land on the page unseen. */}
      <div data-sky className="opening-sky pointer-events-auto absolute inset-0">
        {show.stars.map((s, i) => (
          <span
            key={i}
            className="opening-star absolute rounded-full"
            style={{
              left: s.x,
              top: s.y,
              width: s.r * 2,
              height: s.r * 2,
              animationDelay: `${s.delay}ms`,
            }}
          />
        ))}
        <p
          data-name
          className="opening-name absolute inset-x-0 text-center font-display font-extrabold"
          style={{ top: show.nameY, transform: 'translateY(-50%)' }}
        >
          {brand.name}
        </p>
        {show.hem.map((c, i) => (
          <div key={i} className="absolute" style={{ left: c.x, top: c.y }}>
            <CloudShape width={c.w} back={false} />
          </div>
        ))}
        {show.clouds.map((c, i) => (
          <div key={i} data-cloud className="absolute" style={{ left: c.x, top: c.y }}>
            <CloudShape width={c.w} back={c.back} />
          </div>
        ))}
      </div>
      {show.sparks.map((s, i) => (
        <div
          key={i}
          data-spark
          className="absolute"
          style={{ left: s.x - s.size / 2, top: s.y - s.size / 2, transform: 'scale(0)' }}
        >
          <Sparkle size={s.size} />
        </div>
      ))}
      <div data-dragon className="absolute top-0 left-0 will-change-transform">
        <Dragon mood={mood} size={show.size} />
      </div>
    </div>
  );
}
