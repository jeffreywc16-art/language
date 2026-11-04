'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateConfig } from '@/app/actions/admin';
import Icon from '@/components/ui/Icon';
import { settled } from '@/lib/result';

export type Result = { text: string; ms: number; error?: string };
export type Clip = {
  id: string;
  seconds: number | null;
  at: string;
  results: Record<string, Result>;
};

// One clip and what each transcriber heard. "Make default" sets the premium
// default hearing for everyone who hasn't picked their own.
export default function ClipCard({
  clip,
  transcribers,
  current,
  running,
  onRerun,
}: {
  clip: Clip;
  transcribers: { id: string; label: string }[];
  current: string;
  running: Set<string>;
  onRerun: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex items-center gap-3">
        <audio
          controls
          preload="none"
          src={`/api/clips/${clip.id}/audio`}
          className="h-9 max-w-full min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={onRerun}
          className="rounded-full p-2 text-ink-faint"
          aria-label="Run again"
        >
          <Icon name="retry" size={18} />
        </button>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {transcribers.map((t) => {
            const r = clip.results[t.id];
            const busy = running.has(`${clip.id}|${t.id}`);
            return (
              <tr key={t.id} className="border-t border-line align-top">
                <td className="w-28 py-2 pr-3 text-ink-faint sm:w-40">
                  {t.label}
                  {r && !r.error && (
                    <div className="font-mono text-xs">{(r.ms / 1000).toFixed(1)}s</div>
                  )}
                </td>
                <td className="py-2 pr-3 break-words">
                  {busy ? (
                    <span className="dots text-ink-faint" />
                  ) : r?.error ? (
                    <span className="text-warn">{r.error.slice(0, 160)}</span>
                  ) : (
                    r?.text
                  )}
                </td>
                <td className="w-20 py-2 text-right">
                  {current === t.id ? (
                    <span className="inline-flex items-center gap-1 text-xs text-accent">
                      <Icon name="check" size={14} /> Default
                    </span>
                  ) : (
                    r &&
                    !r.error && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const res = await settled(updateConfig({ defaultTranscriber: t.id }));
                            if (res.ok) router.refresh();
                          })
                        }
                        className="rounded-full bg-sunk px-3 py-1 text-xs"
                      >
                        Make default
                      </button>
                    )
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
