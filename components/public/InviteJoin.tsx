'use client';

import { useState, useSyncExternalStore } from 'react';
import { signInWithInvite } from '@/app/actions/auth';
import Icon from '@/components/ui/Icon';
import { isInAppBrowser, noSubscribe } from '@/components/public/inApp';

// The invite page's join step. Invite links get opened from chats, and inside
// a chat app's browser Google refuses to sign anyone in, so there we don't
// offer a button that can only fail: we ask them to move to a real browser.
export default function InviteJoin({ code }: { code: string }) {
  // null on the server and during hydration: we can't know the browser until we're in it.
  const inApp = useSyncExternalStore(
    noSubscribe,
    () => isInAppBrowser(navigator.userAgent),
    () => null,
  );

  if (inApp === null) return <div className="h-28" />;
  if (inApp) return <OpenElsewhere />;

  return (
    <div className="flex flex-col items-start gap-5">
      <form action={signInWithInvite.bind(null, code)}>
        <button
          type="submit"
          className="h-12 rounded-full bg-accent px-8 font-medium text-accent-ink shadow-lift transition-transform active:scale-[0.98]"
        >
          Sign in with Google
        </button>
      </form>
      {/* A full page load, not a client navigation, so /install's early
          listener is there when Chrome offers the install prompt. */}
      <a href="/install" className="text-sm text-ink-soft underline underline-offset-4">
        How to put it on your home screen
      </a>
    </div>
  );
}

function OpenElsewhere() {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  // Only ever rendered in the browser (the parent waits until it knows which one).
  const url = window.location.href;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('yes');
    } catch {
      // Some in-app browsers block the clipboard; the link is on screen to copy by hand.
      setCopied('failed');
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
      <p className="font-medium">Open this link in Safari or Chrome to sign in</p>
      <p className="text-sm text-ink-soft">
        Google doesn’t allow signing in from inside this app. Copy the link, then paste it into your
        browser.
      </p>
      <p className="rounded-lg bg-sunk px-3 py-2 font-mono text-sm break-all text-ink-soft select-all">
        {url}
      </p>
      <button
        type="button"
        onClick={copy}
        className="flex h-11 items-center justify-center gap-2 self-start rounded-full bg-accent px-6 font-medium text-accent-ink"
      >
        <Icon name={copied === 'yes' ? 'check' : 'link'} size={18} />
        {copied === 'yes' ? 'Copied' : 'Copy link'}
      </button>
      {copied === 'failed' && (
        <p className="text-sm text-warn">
          Couldn’t copy here. Press and hold the link above instead.
        </p>
      )}
    </div>
  );
}
