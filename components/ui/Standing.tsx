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
  /** Called with the tier a response came back on. */
  saw: (tier: Tier) => void;
};

const Ctx = createContext<Standing | null>(null);

export function StandingProvider({
  initial,
  children,
}: {
  initial: { tier: Tier; balanceMicros: number; isAdmin: boolean };
  children: React.ReactNode;
}) {
  const [tier, setTier] = useState<Tier>(initial.tier);
  const saw = useCallback((t: Tier) => setTier(t), []);
  const value = useMemo(
    () => ({ tier, balanceMicros: initial.balanceMicros, isAdmin: initial.isAdmin, saw }),
    [tier, initial.balanceMicros, initial.isAdmin, saw],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStanding(): Standing {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStanding outside StandingProvider');
  return s;
}
