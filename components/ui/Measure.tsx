'use client';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

// Vercel's visit counts and page speeds, as on Jack's other sites (no cookies,
// no one named). An invite link carries its private code in the address, so
// the code is blanked before anything is sent.
const hideCode = <T extends { url: string }>(event: T): T => ({
  ...event,
  url: event.url.replace(/\/i\/[^/?#]+/, '/i/[code]'),
});

export default function Measure() {
  return (
    <>
      <Analytics beforeSend={hideCode} />
      <SpeedInsights beforeSend={hideCode} />
    </>
  );
}
