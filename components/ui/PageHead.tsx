'use client';

import { usePathname } from 'next/navigation';
import BackLink from '@/components/ui/BackLink';
import { parentOf } from '@/components/ui/nav';

// The head of every screen (one-way-kit): the way back when the screen has a
// parent in components/ui/nav.ts, the name in the display face, and at most
// one small thing at its right. A screen with a parent gets the way back
// without asking, so a screen without one can't be written.
// scripts/check-one-way.mjs keeps <h1> in here (the landing's wordmark aside).
//
// `size="lg"` is the public pages' larger name (an invite, the install
// steps, the legal pages), which stands alone under the brand.
export default function PageHead({
  title,
  aside,
  size = 'md',
  back,
  className = '',
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  size?: 'md' | 'lg';
  back?: { parent?: string; onBack?: () => void };
  className?: string;
}) {
  const pathname = usePathname();
  const hasBack = !!(back?.parent ?? parentOf(pathname));
  const framed = hasBack || !!aside;
  const h1 = (
    <h1
      className={`font-display text-balance text-ink ${size === 'lg' ? 'text-4xl leading-tight' : 'text-3xl'} ${framed ? 'min-w-0 flex-1' : className}`}
    >
      {title}
    </h1>
  );
  if (!framed) return h1;
  return (
    <header className={`flex items-center gap-2 ${className}`}>
      {hasBack && <BackLink parent={back?.parent} onBack={back?.onBack} />}
      {h1}
      {aside}
    </header>
  );
}
