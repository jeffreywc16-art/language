import Link from 'next/link';
import { brand } from '@/lib/brand';

// The signed-out pages (invite, install, privacy, terms): one calm column,
// clear of the notch and the home bar when opened from the home screen.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col pt-[max(1.5rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]">
      <header>
        <Link href="/" className="font-display text-lg text-ink-soft">
          {brand.name}
        </Link>
      </header>
      <main className="flex flex-1 flex-col py-10">{children}</main>
    </div>
  );
}
