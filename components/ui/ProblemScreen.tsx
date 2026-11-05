'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import PageHead from '@/components/ui/PageHead';
import { Frame } from '@/components/ui/Frame';
import { REASON, SERVER_DOWN } from '@/lib/result';

// A whole screen that can't be shown (one-way-kit): app/error.tsx and
// app/not-found.tsx re-export these, so Next's own screens never show. A
// failure inside a screen is Problem.tsx.

/** Its name, why, and a way home. */
function ProblemScreen({
  title,
  reason,
  again,
}: {
  title: string;
  reason: string;
  again?: () => void;
}) {
  return (
    <Frame>
      <PageHead title={title} className="mb-4" />
      <p className="mb-6 text-ink-soft">{reason}</p>
      <div className="flex flex-wrap items-center gap-6">
        {again && (
          <button type="button" onClick={again} className="btn btn-sm">
            Try again
          </button>
        )}
        <Link href="/" className="text-accent underline underline-offset-4">
          Go to Blethery
        </Link>
      </div>
    </Frame>
  );
}

/** error.tsx: what was unexpected. Expected failures say their reason where
 *  they happen. A thrown message is hidden in production, but its digest is
 *  not, and says when the database could not be reached (lib/db/unreached.ts;
 *  code-quality 15: server down is its own state). */
export function PageError({ digest, reset }: { digest?: string; reset: () => void }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <ProblemScreen
      title="This screen can’t be shown"
      reason={
        digest === SERVER_DOWN ? REASON.serverDown : 'Something went wrong while it was opening.'
      }
      again={() =>
        start(() => {
          router.refresh();
          reset();
        })
      }
    />
  );
}

/** not-found.tsx: an address that leads nowhere. */
export function NotFound() {
  return <ProblemScreen title="Nothing here" reason="That address doesn’t lead anywhere." />;
}
