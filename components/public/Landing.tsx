import Link from 'next/link';
import { signInWithGoogle } from '@/app/actions/auth';
import { brand } from '@/lib/brand';
import Dragon from '@/components/ui/Dragon';

// What a signed-out visitor sees at `/` (after Echo's SignIn). Signing in here
// only works for people who already have an account: new people come in
// through an invite link (/i/<code>), which carries the code through Google.
export default function Landing() {
  return (
    <main className="flex min-h-dvh flex-col items-center px-6 pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-10">
        <div className="flex flex-col items-center gap-4">
          <Dragon mood="wave" size={150} perch className="md:h-52 md:w-52" />
          <h1 className="font-display text-6xl leading-none font-extrabold text-accent">
            {brand.name}
            {/* Marks the name as claimed (terms, "The name"). */}
            <sup className="ml-0.5 align-super text-base text-ink-faint">™</sup>
          </h1>
          <p className="text-balance text-ink-soft">{brand.tagline}</p>
          <p className="text-sm text-balance text-ink-faint">
            Hello · Hola · Bonjour · 你好 · Hallo · Ciao · こんにちは · 안녕 · Olá
          </p>
        </div>
        <form action={signInWithGoogle} className="flex flex-col items-center gap-4">
          <button type="submit" className="btn px-8">
            Sign in with Google
          </button>
          <p className="text-sm text-balance text-ink-faint">
            It’s invite-only for now. If a friend sent you a link, open that to join.
          </p>
        </form>
      </div>
      <nav className="flex flex-wrap justify-center gap-4 text-xs text-ink-faint">
        <span>{brand.name}™ is a trademark of Jack Chen</span>
        <Link href="/privacy" className="underline-offset-4 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="underline-offset-4 hover:underline">
          Terms
        </Link>
      </nav>
    </main>
  );
}
