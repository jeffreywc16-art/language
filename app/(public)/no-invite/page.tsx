import Link from 'next/link';
import { brand } from '@/lib/brand';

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
            body: 'Something went wrong signing in with Google. It’s usually a blip, so give it another go in a moment.',
            action: 'Try again',
          }
        : {
            title: 'Not just yet',
            body: `${brand.name} is invite-only for now. Ask a friend who uses it for a link.`,
            action: `Back to ${brand.name}`,
          };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl leading-tight">{title}</h1>
      <p className="text-lg text-ink-soft">{body}</p>
      <Link href="/" className="text-accent underline underline-offset-4">
        {action}
      </Link>
    </div>
  );
}
