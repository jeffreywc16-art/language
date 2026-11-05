import Link from 'next/link';
import InviteJoin from '@/components/public/InviteJoin';
import { viewInvite } from '@/lib/invites/manage';
import { formatUsd } from '@/lib/money/math';
import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';

// An invite link holds a private code: never in search.
export const metadata = { robots: { index: false, follow: false } };

// An invite link. Reading it never claims it: the code is only carried into
// sign-in by the button's server action, and spent when the account is made.

const GONE = {
  used: 'This invite has already been used. Each link works once, so ask your friend for a new one.',
  revoked:
    'This invite was taken back by the person who made it. Ask them for a new link if you’d still like to join.',
  unknown:
    'We couldn’t find this invite. Check the link is complete, or ask your friend to send it again.',
};

export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const invite = await viewInvite(code);

  if (invite.state !== 'open')
    return (
      <div className="flex flex-col gap-6">
        <p className="text-lg text-ink-soft">{GONE[invite.state]}</p>
        <Link href="/" className="text-accent underline underline-offset-4">
          Go to {brand.name}
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHead size="lg" title={`${invite.inviter} invited you to ${brand.name}`} />
        <p className="text-ink-soft">
          It’s a friend to talk with out loud in the language you’re learning, one who remembers who
          you are.
        </p>
        <p className="text-ink-soft">
          {invite.creditMicros > 0
            ? `Comes with ${formatUsd(invite.creditMicros, { whole: true })} of credit.`
            : 'This month’s free credit has run out, but you can still join.'}
        </p>
      </div>
      <InviteJoin code={code} />
    </div>
  );
}
