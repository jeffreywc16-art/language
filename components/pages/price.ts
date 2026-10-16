import { formatUsd, usdToMicros } from '@/lib/money/math';

// What a choice costs the person per minute of talk: our cost times Jack's
// markup, since that is what their balance actually pays.
export const perMinute = (costUsd: number, markup: number) =>
  `about ${formatUsd(usdToMicros(costUsd * markup))} a minute`;
