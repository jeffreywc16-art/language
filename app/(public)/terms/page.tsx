import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';

export const metadata = { title: `Terms · ${brand.name}` };

// Built ahead of time: no wait needed, and the build fails if it ever stops being.
export const dynamic = 'error';

export default function TermsPage() {
  return (
    <article className="flex flex-col gap-6 leading-relaxed text-ink-soft [&_h2]:mt-2 [&_h2]:font-medium [&_h2]:text-ink">
      <header className="flex flex-col gap-2">
        <PageHead size="lg" title="Terms" />
        <p className="text-sm text-ink-faint">15 October 2026</p>
      </header>

      <p>
        {brand.name} is a small app Jack runs for friends. Using it means you’re fine with the
        following.
      </p>

      <h2>Who it’s for</h2>
      <p>It’s invite-only. You’re here because a friend asked you along.</p>

      <h2>Credit</h2>
      <p>
        You pay ahead with credit, and it’s spent as you use {brand.name}. Credit isn’t refundable,
        unless Jack decides to refund it, and anything left over is lost if you delete your account.
      </p>
      <p>
        When your credit runs out you can keep talking in basic mode, with simpler voices and a
        daily limit.
      </p>

      <h2>Be decent</h2>
      <p>
        Use it to learn and to talk. Don’t use it to hurt anyone, and don’t try to break it or run
        up costs on purpose.
      </p>

      <h2>The name</h2>
      <p>
        {brand.name}™, the {brand.name} name and logo, and {brand.domain} are trademarks of Jack
        Chen, used in commerce since October 2026. Please don’t use them, or anything confusingly
        similar, for another product or service without Jack’s written permission.
      </p>

      <h2>No promises</h2>
      <p>
        {brand.name} is provided as it is. It may be down sometimes, and it may change. Your friend
        is an AI and can be wrong, about the language and about anything else, so don’t lean on it
        for things that matter.
      </p>
    </article>
  );
}
