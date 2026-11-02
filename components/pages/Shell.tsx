import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import Going from '@/components/ui/Going';

// The frame every secondary screen shares: a way back, a title, and room on
// the right for the basic-mode mark (which needs the signed-in layout's
// Standing, so pages pass it in rather than this frame assuming it).

export default function Shell({
  title,
  back = '/',
  right,
  children,
}: {
  title: string;
  back?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="mx-auto w-full max-w-2xl px-4 pb-24"
      style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
    >
      <header className="mb-6 flex items-center gap-2">
        <Link href={back} className="press -ml-2 rounded-full p-2 text-ink-faint" aria-label="Back">
          <Going>
            <Icon name="back" />
          </Going>
        </Link>
        <h1 className="flex-1 font-display text-3xl">{title}</h1>
        {right}
      </header>
      {children}
    </div>
  );
}

export function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="mb-9">
      <h2 className="mb-1 text-sm font-semibold text-ink-faint">{title}</h2>
      {note && <p className="mb-3 text-sm text-ink-faint">{note}</p>}
      {children}
    </section>
  );
}

/** Shown under a control when a server action says no. */
export function Problem({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mt-2 text-sm text-warn">{error}</p>;
}
