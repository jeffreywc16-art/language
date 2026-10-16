import { pageUser } from '@/lib/auth/page';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell from '@/components/pages/Shell';
import MemoryEditor from '@/components/pages/me/MemoryEditor';

export default async function AboutMePage() {
  const user = await pageUser();
  return (
    <Shell title="About me" back="/settings" right={<BasicMark />}>
      <p className="mb-5 text-sm text-ink-soft">
        What your partner remembers about you. It updates this after each conversation, and you can
        change anything here.
      </p>
      <MemoryEditor initial={user.memory} />
    </Shell>
  );
}
