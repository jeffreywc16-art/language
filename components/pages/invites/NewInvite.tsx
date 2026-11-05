'use client';

import { useState, useTransition } from 'react';
import { newInvite } from '@/app/actions/credit';
import { brand } from '@/lib/brand';
import Icon from '@/components/ui/Icon';
import { Problem } from '@/components/ui/Problem';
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
      <button type="button" onClick={make} disabled={pending} className="btn">
        <Icon name="plus" size={18} />
        {pending ? 'Making a link…' : link ? 'Make another link' : 'Make an invite link'}
      </button>
      {link && (
        <div className="mt-4 panel p-4">
          <p className="mb-3 font-mono text-sm break-all">{link}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void copy()} className="btn btn-quiet btn-sm">
              <Icon name={copied ? 'check' : 'link'} size={16} />
              {copied ? 'Copied' : 'Copy'}
            </button>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button type="button" onClick={share} className="btn btn-quiet btn-sm">
                <Icon name="share" size={16} /> Share
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-ink-faint">Each link works once.</p>
        </div>
      )}
      <Problem reason={error} />
    </div>
  );
}
