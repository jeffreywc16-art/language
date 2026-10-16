'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Tier } from '@/lib/ai/stacks';

// Where this person stands right now: premium or basic, and their balance.
// The signed-in layout seeds it; a turn or a card answer that reports a
// different tier updates it, which is what makes the basic sweep play the
// moment credit runs out (components/ui/BasicSweep.tsx).

type Standing = {
  tier: Tier;
  balanceMicros: number;
  isAdmin: boolean;
  /** Basic by choice (the owner's "Try basic mode"), not because credit ran out. */
  forced: boolean;
  /** Called with the tier a response came back on. */
  saw: (tier: Tier) => void;
};

const Ctx = createContext<Standing | null>(null);

export function StandingProvider({
  initial,
  children,
}: {
  initial: { tier: Tier; balanceMicros: number; isAdmin: boolean; forced: boolean };
  children: React.ReactNode;
}) {
  const [tier, setTier] = useState<Tier>(initial.tier);
  // When the server's answer changes (Jack flips "Try basic mode", or tops up),
  // follow it; a turn reporting a tier in between still updates it via saw().
  const [from, setFrom] = useState<Tier>(initial.tier);
  if (from !== initial.tier) {
    setFrom(initial.tier);
    setTier(initial.tier);
  }
  const saw = useCallback((t: Tier) => setTier(t), []);
  const value = useMemo(
    () => ({
      tier,
      balanceMicros: initial.balanceMicros,
      isAdmin: initial.isAdmin,
      forced: initial.forced,
      saw,
    }),
    [tier, initial.balanceMicros, initial.isAdmin, initial.forced, saw],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStanding(): Standing {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStanding outside StandingProvider');
  return s;
}
