'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { parentOf, routeOf } from '@/components/ui/nav';
import { hasMoved, noteMove } from '@/components/ui/navMemory';

// The way back (one-way-kit), in Blethery's look: the arrow top left, in the
// same place on every screen. It is a step back, like the swipe, to where you
// came from: Credit opened from Talk goes back to Talk, Settings opened from
// Cards back to Cards. Opened cold there is no step to take, so it goes to
// the screen's parent in components/ui/nav.ts. scripts/check-one-way.mjs
// keeps the back arrow and history in here.

/** Lives in the root layout: notices the first move inside the app. */
export function NavMemory() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    noteMove();
  }, [pathname]);
  return null;
}

type NavEntry = { url: string | null };
type NavigationLike = EventTarget & {
  currentEntry: { index: number } | null;
  entries(): NavEntry[];
};

function navigation(): NavigationLike | undefined {
  return (window as unknown as { navigation?: NavigationLike }).navigation;
}

/** Where a step back lands, when it lands on a screen of this app: a path,
 *  '' when the browser cannot say, or null when there is no step to take. */
function previous(): string | null {
  const nav = navigation();
  // Without the Navigation API a browser cannot say where a step back lands.
  if (!nav) return hasMoved() ? '' : null;
  const at = nav.currentEntry?.index ?? 0;
  const url = at > 0 ? nav.entries()[at - 1]?.url : null;
  if (!url) return null;
  const u = new URL(url);
  if (u.origin !== window.location.origin) return null;
  return routeOf(u.pathname) ? u.pathname + u.search : null;
}

function subscribe(onChange: () => void) {
  const nav = navigation();
  nav?.addEventListener('currententrychange', onChange);
  return () => nav?.removeEventListener('currententrychange', onChange);
}

export default function BackLink({
  parent,
  onBack,
}: {
  /** The parent with its query, when it has one (a deck goes back to its language's cards). */
  parent?: string;
  /** Something to stop first (the cards' mic and voice). */
  onBack?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const prev = useSyncExternalStore(subscribe, previous, () => null);
  const fallback = parent ?? parentOf(pathname);
  if (!fallback) return null;
  return (
    <Link
      href={prev || fallback}
      onClick={(e) => {
        onBack?.();
        if (prev === null || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        router.back();
      }}
      className="-ml-2 shrink-0 rounded-full p-2 text-ink-faint"
      aria-label="Back"
    >
      <Icon name="back" />
    </Link>
  );
}
