import Link from 'next/link';
import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';
import Dragon from '@/components/ui/Dragon';

// The last onboarding screen: the install nudge (skippable) and the way in.
export default function Done() {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Dragon mood="cheer" size={140} className="self-center" />
      <PageHead title="You're all set." />
      <p className="text-ink-soft">
        Put {brand.name} on your home screen so your friend is one tap away, like any other app.
      </p>
      <div className="mt-auto flex flex-col gap-3">
        <Link href="/install" className="btn btn-quiet">
          Add to home screen
        </Link>
        <Link href="/" className="btn">
          Start talking
        </Link>
      </div>
    </div>
  );
}
