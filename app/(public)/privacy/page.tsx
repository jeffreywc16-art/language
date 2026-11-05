import { brand } from '@/lib/brand';
import PageHead from '@/components/ui/PageHead';

export const metadata = { title: `Privacy · ${brand.name}` };

// Built ahead of time: no wait needed, and the build fails if it ever stops being.
export const dynamic = 'error';

// Plain English, kept true to the code: if what we store or who we send it to
// changes (lib/db/schema, lib/ai/catalog, lib/speech), this page changes with it.
export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-6 leading-relaxed text-ink-soft [&_h2]:mt-2 [&_h2]:font-medium [&_h2]:text-ink">
      <header className="flex flex-col gap-2">
        <PageHead size="lg" title="Privacy" />
        <p className="text-sm text-ink-faint">15 October 2026</p>
      </header>

      <p>
        {brand.name} is a small app for friends. Here is what it keeps, who helps run it, and how to
        make it forget you.
      </p>

      <h2>What we keep</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Your name, email and photo from Google, so you can sign in.</li>
        <li>Your conversations, their transcripts, and the voice recordings behind them.</li>
        <li>Your cards and your answers to them, with the audio.</li>
        <li>The note your friend keeps about you, so it remembers who you are.</li>
        <li>
          Your payments: amounts and dates. Never your card number. Stripe holds that, not us.
        </li>
        <li>
          If you sign in before you’re invited: just your name and email, on the waitlist, until
          you’re let in. Ask to be taken off any time.
        </li>
      </ul>

      <h2>How long</h2>
      <p>
        Until you delete your account. Then it’s all gone, except the payment records, which we keep
        with your name taken off so the accounts still add up.
      </p>

      <h2>Who helps run it</h2>
      <p>
        To hear you, think of a reply and speak it, your words and voice go to these services, only
        for that:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Vercel, which hosts the app, and its AI Gateway with the model makers behind it:
          Anthropic, OpenAI, Google, Microsoft, xAI and Fish Audio.
        </li>
        <li>Cloudflare, which stores recordings.</li>
        <li>
          Cartesia, ElevenLabs, AssemblyAI, Soniox and Speechmatics, for voices and listening.
        </li>
        <li>Neon, for the database.</li>
        <li>Stripe, for payments.</li>
        <li>Google, for sign-in.</li>
      </ul>
      <p>
        Vercel also counts visits and how fast pages load, without cookies and without knowing who
        you are.
      </p>

      <h2>What we don’t do</h2>
      <p>No ads. We don’t sell your data or share it with anyone else.</p>

      <h2>Deleting your account</h2>
      <p>
        Go to Settings and tap Delete my account. Questions? Ask the friend who invited you, or
        Jack, who runs {brand.name}.
      </p>
    </article>
  );
}
