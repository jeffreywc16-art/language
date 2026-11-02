import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import Going from '@/components/ui/Going';

type Item = { href: string; icon: string; label: string; detail?: string };

export default function Links({ items }: { items: Item[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            className="block px-4 py-3 transition-colors duration-150 active:bg-sunk"
          >
            <Going className="flex items-center gap-3">
              <Icon name={i.icon} size={20} className="text-ink-faint" />
              <span className="flex-1">{i.label}</span>
              {i.detail && <span className="text-sm text-ink-faint">{i.detail}</span>}
              <Icon name="back" size={16} className="rotate-180 text-ink-faint" />
            </Going>
          </Link>
        </li>
      ))}
    </ul>
  );
}
