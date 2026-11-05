// Every screen, said once (one-way-kit): a place (somewhere you land, with no
// way back), or a screen inside one with the parent the way back goes to when
// there is no step back to take, and its name. BackLink and PageHead read the
// parent from here, RouteWait the name, and scripts/check-one-way.mjs fails
// the build on a page this does not list. Kept free of React.

export type Route =
  { kind: 'place'; name: string } | { kind: 'screen'; name: string; parent: string };

export const ROUTES: Record<string, Route> = {
  '/': { kind: 'place', name: 'Talk' },
  // Talk and Cards are two places side by side, each one tap from the other
  // (Jack, 2026-11-05: cards had only a way back, not a way across).
  '/cards': { kind: 'place', name: 'Cards' },
  '/cards/deck': { kind: 'screen', name: 'Deck', parent: '/cards' },
  '/settings': { kind: 'screen', name: 'Settings', parent: '/' },
  '/credit': { kind: 'screen', name: 'Credit', parent: '/settings' },
  '/invites': { kind: 'screen', name: 'Invite a friend', parent: '/settings' },
  '/me': { kind: 'screen', name: 'About me', parent: '/settings' },
  '/admin': { kind: 'screen', name: 'Admin', parent: '/settings' },
  '/bakeoff': { kind: 'screen', name: 'Bake-off', parent: '/admin' },
  '/welcome': { kind: 'place', name: 'Welcome' },
  '/i/[code]': { kind: 'place', name: 'Your invite' },
  '/install': { kind: 'place', name: 'Put Blethery on your home screen' },
  '/no-invite': { kind: 'place', name: 'Not yet' },
  '/privacy': { kind: 'place', name: 'Privacy' },
  '/terms': { kind: 'place', name: 'Terms' },
};

function pattern(route: string): RegExp {
  const src = route
    .split('/')
    .map((seg) => (seg.startsWith('[') ? '/([^/]+)' : seg && `/${seg}`))
    .join('');
  return new RegExp(`^${src}/?$`);
}

/** The route a path is; a literal route wins over a bracketed one. */
export function routeOf(path: string): string | null {
  const pathname = path.split(/[?#]/)[0] || '/';
  let best: string | null = null;
  for (const route of Object.keys(ROUTES)) {
    if (!pattern(route).test(pathname)) continue;
    if (!route.includes('[')) return route;
    best ??= route;
  }
  return best;
}

/** Where the way back goes from a path when there is no step back to take. */
export function parentOf(path: string): string | null {
  const route = routeOf(path);
  const r = route ? ROUTES[route] : null;
  return r?.kind === 'screen' ? r.parent : null;
}
