'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { brand } from '@/lib/brand';
import { isIOS, isInAppBrowser, isInstalled } from '@/components/public/inApp';
import { AndroidSteps, IPhoneSteps } from '@/components/public/InstallSteps';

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

  if (way === 'ios') return <IPhoneSteps chrome={/CriOS/.test(navigator.userAgent)} />;

  if (way === 'prompt')
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={install}
          className="h-14 rounded-full bg-accent px-8 text-lg font-medium text-accent-ink shadow-lift transition-transform active:scale-[0.98]"
        >
          Install {brand.name}
        </button>
        <p className="text-sm text-ink-faint">
          One tap, then Install. It lands on your home screen like any other app.
        </p>
      </div>
    );

  if (/Android/i.test(navigator.userAgent)) return <AndroidSteps />;

  return (
    <p className="text-ink-soft">
      Open your browser’s menu and look for <span className="text-ink">Install app</span> or{' '}
      <span className="text-ink">Add to Home screen</span>.
    </p>
  );
}
