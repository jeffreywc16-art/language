'use client';

import { useState, useTransition } from 'react';
import { newInvite } from '@/app/actions/credit';
import { brand } from '@/lib/brand';
import Icon from '@/components/ui/Icon';
import { Problem } from '@/components/pages/Shell';
import { settled } from '@/lib/result';

// Makes a single-use link and hands it over: copy it, or share it straight
// into a chat where the phone can.

export default function NewInvite() {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const make = () =>
    start(async () => {
      const r = await settled(newInvite());
      if (r.ok) {
        setLink(`${window.location.origin}/i/${r.data}`);
        setCopied(false);
      }
      setError(r.ok ? null : r.reason);
    });

  const copy = async () => {
    await navigator.clipboard.writeText(link!);
    setCopied(true);
  };

  const share = () =>
    navigator
      .share({ title: brand.name, text: `Come talk with me on ${brand.name}`, url: link! })
      .catch(() => {});

  return (
    <div className="mb-10">
      <button
        type="button"
        onClick={make}
        disabled={pending}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 font-medium text-accent-ink shadow-lift disabled:opacity-50"
      >
        <Icon name="plus" size={18} />
        {pending ? 'Making a link…' : link ? 'Make another link' : 'Make an invite link'}
      </button>
      {link && (
        <div className="mt-4 rounded-2xl border border-line bg-card p-4">
          <p className="mb-3 font-mono text-sm break-all">{link}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex items-center gap-1.5 rounded-full bg-sunk px-4 py-2 text-sm"
            >
              <Icon name={copied ? 'check' : 'link'} size={16} />
              {copied ? 'Copied' : 'Copy'}
            </button>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={share}
                className="inline-flex items-center gap-1.5 rounded-full bg-sunk px-4 py-2 text-sm"
              >
                <Icon name="share" size={16} /> Share
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-ink-faint">Each link works once.</p>
        </div>
      )}
      <Problem error={error} />
    </div>
  );
}
