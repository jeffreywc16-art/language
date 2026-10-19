// Jack's knobs, stored in the one settings row and edited on /admin. Code
// defaults fill anything not set there.

export type Config = {
  /** Price = cost x markup (Jack, 2026-10-15: double, so friends reach basic mode sooner). */
  markup: number;
  /** Free credit each invite carries. */
  inviteCreditMicros: number;
  /**
   * Starter credit for someone let in off the waitlist: still a stranger, so a
   * taste of the full voices before basic mode, not a friend's invite (Jack,
   * 2026-10-19). Zero puts them straight on basic.
   */
  waitlistCreditMicros: number;
  /** Free credit granted across everyone per UTC calendar month. */
  freeBudgetMicros: number;
  /** What basic mode may cost Jack per UTC day, across everyone. */
  basicDailyBudgetMicros: number;
  /** Per person, per their own day, in basic mode. */
  basicTurnsPerDay: number;
  basicAnswersPerDay: number;
  /** Premium defaults for jobs a person may choose. */
  defaultTranscriber: string;
  defaultPartner: string;
};

export const DEFAULT_CONFIG: Config = {
  markup: 2,
  inviteCreditMicros: 10_000_000,
  waitlistCreditMicros: 1_000_000,
  freeBudgetMicros: 50_000_000,
  basicDailyBudgetMicros: 3_000_000,
  basicTurnsPerDay: 60,
  basicAnswersPerDay: 120,
  defaultTranscriber: 'gateway:microsoft/mai-transcribe-2',
  defaultPartner: 'anthropic/claude-haiku-4.5',
};

/** Stored values over the defaults, ignoring anything of the wrong type. */
export function mergeConfig(stored: Partial<Config> | null | undefined): Config {
  const out = { ...DEFAULT_CONFIG };
  for (const key of Object.keys(DEFAULT_CONFIG) as (keyof Config)[]) {
    const v = stored?.[key];
    if (typeof v === typeof DEFAULT_CONFIG[key]) (out as Record<string, unknown>)[key] = v;
  }
  return out;
}
