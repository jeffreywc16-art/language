import Link from 'next/link';
import { brand } from '@/lib/brand';

// The last onboarding screen: the install nudge (skippable) and the way in.
export default function Done() {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-display text-3xl text-balance">You&apos;re all set.</h1>
      <p className="text-ink-soft">
        Put {brand.name} on your home screen so your partner is one tap away, like any other app.
      </p>
      <div className="mt-auto flex flex-col gap-3">
        <Link
          href="/install"
          className="press flex h-12 items-center justify-center rounded-full border border-line bg-card font-medium"
        >
          Add to home screen
        </Link>
        <Link
          href="/"
          className="press flex h-12 items-center justify-center rounded-full bg-accent font-medium text-accent-ink shadow-lift"
        >
          Start talking
        </Link>
      </div>
    </div>
  );
}
