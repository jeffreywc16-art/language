import Link from 'next/link';
import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';

// Where sign-in sends people it can't let in. `why` comes from our own sign-in
// check (lib/auth/admit.ts); `error` is Auth.js's, since this is also its error
// page (auth.ts), for when Google sign-in itself goes wrong.

export default async function NoInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { why, error } = await searchParams;
  const { title, body, action } =
    why === 'invite-used'
      ? {
          title: 'That invite’s gone',
          body: 'That invite was just used by someone else. Ask your friend for a new link.',
          action: `Back to ${brand.name}`,
        }
      : error && !why
        ? {
            title: 'That didn’t work',
            body: 'Sign-in didn’t finish. That can happen after going back partway through. Start again from the beginning.',
            action: 'Start again',
          }
        : {
            title: 'You’re on the waitlist',
            body: `${brand.name} is invite-only for now, so we’ve put you on the list. Once you’re let in, sign in again with the same Google account. If a friend already uses ${brand.name}, an invite link from them gets you in straight away.`,
            action: `Back to ${brand.name}`,
          };

  return (
    <div className="flex flex-col gap-6">
      <PageHead size="lg" title={title} />
      <p className="text-lg text-ink-soft">{body}</p>
      <Link href="/" className="text-accent underline underline-offset-4">
        {action}
      </Link>
    </div>
  );
}
