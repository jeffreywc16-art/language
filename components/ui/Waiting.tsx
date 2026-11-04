import { ROUTES } from '@/components/ui/nav';
import { Frame } from '@/components/ui/Frame';
import PageHead from '@/components/ui/PageHead';

// A screen's wait (one-way-kit), in Blethery's own look: the spinner ring the
// rest of the app waits with. A tap on a screen shows its head and the ring at
// once, instead of nothing until the server answers (a slow answer is often
// Neon waking up). Every loading.tsx is a RouteWait (scripts/check-one-way.mjs).

export function RouteWait({ route }: { route: string }) {
  const r = ROUTES[route];
  if (!r || r.kind === 'place' || r.bare)
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
        <span className="spinner text-ink-faint" />
      </div>
    );
  return (
    <Frame>
      <PageHead title={r.name} className="mb-6" />
      <div className="flex justify-center pt-16" aria-busy="true">
        <span className="spinner text-ink-faint" />
      </div>
    </Frame>
  );
}
