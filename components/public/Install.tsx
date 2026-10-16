'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { brand } from '@/lib/brand';
import { isIOS, isInAppBrowser, isInstalled } from '@/components/public/inApp';

// One install path per browser: Chrome and Edge get a real button (their
// `beforeinstallprompt`), iPhone and iPad get the Share-sheet steps (Safari has
// no prompt to call), and in-app browsers are sent to a real one first.

type InstallPrompt = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
  interface Window {
    /** Set by the inline script on app/(public)/install/page.tsx, or by subscribe() below. */
    __installPrompt?: InstallPrompt;
  }
}

type Way = 'installed' | 'in-app' | 'ios' | 'prompt' | 'menu';

function wayNow(): Way {
  if (isInstalled()) return 'installed';
  if (isInAppBrowser(navigator.userAgent)) return 'in-app';
  if (isIOS()) return 'ios';
  return window.__installPrompt ? 'prompt' : 'menu';
}

// Hears the prompt directly too, for when we got here by client navigation and
// the page's inline script never ran.
function subscribe(changed: () => void) {
  const caught = (e: Event) => {
    e.preventDefault();
    window.__installPrompt = e as InstallPrompt;
    changed();
  };
  window.addEventListener('beforeinstallprompt', caught);
  window.addEventListener('installprompt', changed);
  return () => {
    window.removeEventListener('beforeinstallprompt', caught);
    window.removeEventListener('installprompt', changed);
  };
}

export default function Install() {
  const way = useSyncExternalStore(subscribe, wayNow, () => null);
  // Setting it re-renders, which re-reads the (now spent) prompt.
  const [answer, setAnswer] = useState<'accepted' | 'dismissed' | null>(null);

  async function install() {
    const prompt = window.__installPrompt;
    if (!prompt) return;
    // A prompt can be shown once; Chrome sends a fresh one if it's willing to ask again.
    window.__installPrompt = undefined;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setAnswer(outcome);
  }

  if (way === null) return null;

  if (way === 'installed' || answer === 'accepted')
    return (
      <div className="flex flex-col gap-4">
        <p className="text-lg">You’re all set.</p>
        <Link href="/" className="self-start text-accent underline underline-offset-4">
          Open {brand.name}
        </Link>
      </div>
    );

  if (way === 'in-app')
    return (
      <p className="rounded-2xl border border-line bg-card p-5 text-ink-soft">
        This app’s browser can’t add things to your home screen. Open this page in Safari or Chrome
        first.
      </p>
    );

  if (way === 'ios') return <IOSSteps />;

  if (way === 'prompt')
    return (
      <button
        type="button"
        onClick={install}
        className="h-12 self-start rounded-full bg-accent px-8 font-medium text-accent-ink shadow-lift transition-transform active:scale-[0.98]"
      >
        Install {brand.name}
      </button>
    );

  return (
    <p className="text-ink-soft">
      Open your browser’s menu and look for <span className="text-ink">Install app</span> or{' '}
      <span className="text-ink">Add to Home screen</span>.
    </p>
  );
}

function IOSSteps() {
  return (
    <ol className="flex flex-col gap-4">
      <Step n={1} picture={<Glyph d={SHARE} />}>
        Tap <span className="text-ink">Share</span>, the square with an arrow. On newer iPhones it’s
        inside the <span className="text-ink">···</span> menu.
      </Step>
      <Step n={2} picture={<Glyph d={ADD} />}>
        Scroll down and tap <span className="text-ink">Add to Home Screen</span>.
      </Step>
    </ol>
  );
}

function Step({
  n,
  picture,
  children,
}: {
  n: number;
  picture: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-line bg-card p-4">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
        {picture}
      </div>
      <p className="text-ink-soft">
        <span className="mr-1 text-ink-faint">{n}.</span> {children}
      </p>
    </li>
  );
}

// Safari's own symbols, drawn the way the Share sheet shows them.
const SHARE =
  'M8.5 9.5H7a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17 9.5h-1.5 M12 3v11 M8.5 6.5 12 3l3.5 3.5';
const ADD =
  'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z M12 8.5v7 M8.5 12h7';

function Glyph({ d }: { d: string }) {
  return (
    <svg
      width={30}
      height={30}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}
