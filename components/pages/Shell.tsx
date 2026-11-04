import { Frame } from '@/components/ui/Frame';
import PageHead from '@/components/ui/PageHead';
import SectionHead from '@/components/ui/SectionHead';

// The frame every secondary screen shares: the way back and the name
// (PageHead, whose parent comes from components/ui/nav.ts), and room on the
// right for the basic-mode mark (which needs the signed-in layout's
// Standing, so pages pass it in rather than this frame assuming it).

export default function Shell({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Frame>
      <PageHead title={title} aside={right} className="mb-6" />
      {children}
    </Frame>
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
      <SectionHead>{title}</SectionHead>
      {note && <p className="mb-3 text-sm text-ink-faint">{note}</p>}
      {children}
    </section>
  );
}
