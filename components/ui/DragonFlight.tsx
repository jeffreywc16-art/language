'use client';

import { useEffect, useRef, useState } from 'react';
import Dragon, { type Mood } from '@/components/ui/Dragon';
import { CloudShape, cloudBank, type Cloud } from '@/components/ui/Clouds';
import { brand } from '@/lib/brand';

// The opening (Jack, 2026-11-04: "animations of this dragon flying around
// when the app loads", then "the clouds parting as the dragon flies across and
// reveals the name"). The app opens on a sky full of clouds. The dragon flies
// across through them: each cloud parts away from its path as it passes, and
// the name is uncovered right behind it. It swings back to wave above the
// name, then the whole sky lifts away like a curtain while the dragon drops
// onto its perch (the Dragon a screen shows with `perch`, hidden until it
// arrives, so the one on screen is the one that flew in); a screen without a
// perch sees it zip off the top right. Once per visit (sessionStorage), so
// moving between screens or a refresh doesn't replay it. Reduced motion: no
// opening at all.

const FLOWN = 'blethery-flown';
const LIFT_MS = 700;

type Point = { x: number; y: number; r: number; s: number };
type Leg = { ms: number; ease: (t: number) => number; at: (t: number) => Point; mood: Mood };
type Perch = { x: number; y: number };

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
  Math.max(-28, Math.min(28, (Math.atan2(dy, dx) * 180) / Math.PI / 2.4));

/** The flight, sized to this screen. Positions are the dragon's centre. */
function legs(w: number, h: number, size: number, nameY: number, perch: Perch | null): Leg[] {
  const turnX = w * 0.82;
  const hover = { x: w / 2, y: nameY - size * 0.95 };
  const cx = (t: number) => lerp(-size, turnX, t);
  const cy = (t: number) => nameY + Math.sin(t * Math.PI * 2) * 10;
  const bx = (t: number) => cubic(turnX, w + size * 0.2, w * 0.75, hover.x, t);
  const by = (t: number) => cubic(nameY, nameY - size * 0.6, hover.y - size * 0.5, hover.y, t);
  const arrive: Leg = perch
    ? {
        ms: LIFT_MS + 120,
        ease: (t) => t,
        at: (t) => ({
          x: lerp(hover.x, perch.x, easeInOut(t)),
          y: lerp(hover.y, perch.y, easeBack(t)),
          r: Math.sin(t * Math.PI) * 8,
          s: 1,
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
      // Straight across through the clouds, bobbing on each wingbeat.
      ms: 1250,
      ease: (t) => t,
      at: (t) => {
        const n = Math.min(1, t + 0.02);
        return { x: cx(t), y: cy(t), r: bank(cx(n) - cx(t), cy(n) - cy(t)) + 6, s: 0.9 };
      },
      mood: 'fly',
    },
    {
      // Up and round, back over the name.
      ms: 700,
      ease: easeInOut,
      at: (t) => {
        const n = Math.min(1, t + 0.02);
        return { x: bx(t), y: by(t), r: bank(bx(n) - bx(t), by(n) - by(t)), s: lerp(0.9, 1, t) };
      },
      mood: 'fly',
    },
    {
      ms: 800,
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

type Flight = { size: number; perch: DOMRect | null; nameY: number; clouds: Cloud[] };

export default function DragonFlight() {
  const [flight, setFlight] = useState<Flight | null>(null);
  const [mood, setMood] = useState<Mood>('fly');
  const dragon = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLParagraphElement>(null);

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
      const nameY = window.innerHeight * 0.44;
      setFlight({
        size,
        perch,
        nameY,
        clouds: cloudBank(window.innerWidth, window.innerHeight, nameY),
      });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!flight || !dragon.current || !sky.current || !name.current) return;
    const { size, perch, nameY, clouds } = flight;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const plan = legs(
      w,
      h,
      size,
      nameY,
      perch ? { x: perch.left + perch.width / 2, y: perch.top + perch.height / 2 } : null,
    );
    // The perched dragon hides while its twin flies (globals.css), by a mark
    // on <html>, so nothing React rendered is touched.
    document.documentElement.dataset.dragonFlying = '';
    const total = plan.reduce((sum, l) => sum + l.ms, 0);
    const across = plan[0].ms;
    const lift = total - plan[plan.length - 1].ms;
    const box = name.current.getBoundingClientRect();

    // Sampled finely enough that straight lines between samples read as curves.
    // While crossing, each sample also says how much of the name is uncovered
    // and when the dragon reaches each cloud.
    const frames: Keyframe[] = [];
    const reveal: Keyframe[] = [];
    const reached = clouds.map(() => across + 120);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let start = 0;
    for (const [k, leg] of plan.entries()) {
      const steps = Math.ceil(leg.ms / 30);
      for (let i = 0; i <= steps; i++) {
        const p = leg.at(leg.ease(i / steps));
        const at = start + (leg.ms * i) / steps;
        frames.push({
          offset: at / total,
          transform: `translate(${p.x - size / 2}px, ${p.y - size / 2}px) rotate(${p.r}deg) scale(${p.s})`,
        });
        if (k === 0) {
          const hidden = Math.min(1, Math.max(0, (box.right - p.x) / box.width)) * 100;
          reveal.push({ offset: at / total, clipPath: `inset(-30% ${hidden}% -30% -5%)` });
          clouds.forEach((c, j) => {
            if (reached[j] > at && p.x >= c.x + c.w / 2) reached[j] = at;
          });
        }
      }
      timers.push(setTimeout(() => setMood(leg.mood), start));
      start += leg.ms;
    }
    reveal.push({ offset: 1, clipPath: 'inset(-30% 0% -30% -5%)' });

    const anims = [
      dragon.current.animate(frames, { duration: total, fill: 'both' }),
      name.current.animate(reveal, { duration: total, fill: 'both' }),
      sky.current.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-105%)' }], {
        delay: lift,
        duration: LIFT_MS,
        easing: 'cubic-bezier(0.55, 0, 0.35, 1)',
        fill: 'both',
      }),
      ...Array.from(sky.current.querySelectorAll<HTMLElement>('[data-cloud]'), (el, j) =>
        el.animate(
          [
            { transform: 'translate(0, 0) scale(1)' },
            {
              transform: `translate(${(j % 2 ? 1 : -1) * 24}px, ${clouds[j].up ? -h * 0.5 : h * 0.5}px) scale(1.2)`,
            },
          ],
          {
            delay: reached[j],
            duration: 750,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
            fill: 'both',
          },
        ),
      ),
    ];
    const land = () => delete document.documentElement.dataset.dragonFlying;
    anims[0].onfinish = () => {
      land();
      setFlight(null);
    };
    return () => {
      anims.forEach((a) => a.cancel());
      timers.forEach(clearTimeout);
      land();
    };
  }, [flight]);

  if (!flight) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {/* The sky takes taps while it covers the screen, so none land on the page unseen. */}
      <div ref={sky} className="opening-sky pointer-events-auto absolute inset-0">
        <p
          ref={name}
          className="opening-name absolute inset-x-0 text-center font-display font-black"
          style={{ top: flight.nameY, transform: 'translateY(-50%)' }}
        >
          {brand.name}
        </p>
        {flight.clouds.map((c, i) => (
          <div key={i} data-cloud className="absolute" style={{ left: c.x, top: c.y }}>
            <CloudShape width={c.w} />
          </div>
        ))}
      </div>
      <div ref={dragon} className="absolute top-0 left-0 will-change-transform">
        <Dragon mood={mood} size={flight.size} />
      </div>
    </div>
  );
}
