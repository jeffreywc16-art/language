import { ROUTES } from '@/components/ui/nav';
import { Frame } from '@/components/ui/Frame';
import PageHead from '@/components/ui/PageHead';
import Dragon from '@/components/ui/Dragon';

// A screen's wait (one-way-kit), in Blethery's own look: the dragon hovering
// in place, flapping, its shadow breathing below it. A tap on a screen shows
// its head and the dragon at once, instead of nothing until the server answers
// (a slow answer is often Neon waking up). Every loading.tsx is a RouteWait
// (scripts/check-one-way.mjs). A wait inside a button stays the small spinner.

export function RouteWait({ route }: { route: string }) {
  const r = ROUTES[route];
  if (!r || r.kind === 'place' || r.bare)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <DragonWait />
      </div>
    );
  return (
    <Frame>
      <PageHead title={r.name} className="mb-6" />
      <div className="flex justify-center pt-12">
        <DragonWait size={72} />
      </div>
    </Frame>
  );
}

/** The dragon hovering while something is on its way, with an optional line under it. */
export function DragonWait({ size = 96, children }: { size?: number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 text-ink-faint" aria-busy="true">
      <Dragon mood="fly" size={size} />
      <span
        className="hover-shadow block h-2 rounded-[50%] bg-ink"
        style={{ width: size * 0.45, ['--flap' as string]: '0.3s' }}
      />
      {children}
    </div>
  );
}
