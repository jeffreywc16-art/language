import { pageUser } from '@/lib/auth/page';
import { getConfig } from '@/lib/config.server';
import { learningOf } from '@/lib/people/learning';
import { languageOf } from '@/lib/languages';
import {
  isPartner,
  isTranscriber,
  PARTNERS,
  transcribersFor,
  VOICE_PER_MINUTE,
} from '@/lib/ai/catalog';
import { DEFAULT_THINKING_MS, THINKING_TIMES } from '@/lib/ai/prefs';
import { formatUsd } from '@/lib/money/math';
import { signOutAction } from '@/app/actions/auth';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell, { Section } from '@/components/pages/Shell';
import { perMinute } from '@/components/pages/price';
import NameForm from '@/components/pages/settings/NameForm';
import LanguagesForm from '@/components/pages/settings/LanguagesForm';
import PrefPick from '@/components/pages/settings/PrefPick';
import Voices from '@/components/pages/settings/Voices';
import Links from '@/components/pages/settings/Links';
import DeleteAccount from '@/components/pages/settings/DeleteAccount';
import ForceBasic from '@/components/pages/admin/ForceBasic';
import CardOnFile from '@/components/pages/credit/CardOnFile';
import { cardLabel } from '@/lib/stripe/cards';
import { stripeReady } from '@/lib/stripe/client';

// Prices are per minute of talk at what they'd pay: cost x Jack's markup.
export default async function SettingsPage() {
  const user = await pageUser();
  const [learning, config] = await Promise.all([learningOf(user.id), getConfig()]);
  const { prefs } = user;
  const price = (usd: number) => perMinute(usd, config.markup);
  const codes = learning.map((l) => l.code);
  const chosenVoices = Object.fromEntries(
    codes.map((c) => [c, prefs.voices?.[c]?.voice ?? languageOf(c).voices[0].voice]),
  );

  return (
    <Shell title="Settings" right={<BasicMark />}>
      {user.isAdmin && (
        <Section
          title="Basic mode"
          note="You're never charged. Switch this on to use Blethery the way friends do when their credit runs out."
        >
          <ForceBasic on={!!prefs.forceBasic} />
        </Section>
      )}

      <Section title="Your name" note="What your partner calls you.">
        <NameForm initial={user.callName || user.name.split(' ')[0] || ''} />
      </Section>

      <Section title="Languages">
        <LanguagesForm home={user.homeLanguage} learning={learning} />
      </Section>

      <Section
        title="Hearing"
        note="Who turns your voice into words. Try a few and keep the one that hears you best."
      >
        <PrefPick
          pref="transcriber"
          current={
            isTranscriber(prefs.transcriber) ? prefs.transcriber! : config.defaultTranscriber
          }
          options={transcribersFor([user.homeLanguage, ...learning.map((l) => l.code)]).map(
            (t) => ({
              value: t.id,
              label: t.label,
              detail: price(t.perMinute),
            }),
          )}
        />
      </Section>

      <Section title="Your friend" note="The model that talks with you.">
        <PrefPick
          pref="partner"
          current={isPartner(prefs.partner) ? prefs.partner! : config.defaultPartner}
          options={PARTNERS.map((p) => ({
            value: p.id,
            label: p.label,
            detail: price(p.perMinute),
          }))}
        />
      </Section>

      <Section
        title="Voice"
        note={`Tap one to choose it and hear it. Voices cost ${price(VOICE_PER_MINUTE.cartesia)} of your friend talking. In basic mode your friend uses a simpler voice.`}
      >
        <Voices codes={codes} chosen={chosenVoices} />
      </Section>

      <Section
        title="Thinking time on cards"
        note="How long you get before a card tells you the answer."
      >
        <PrefPick
          pref="thinkingMs"
          current={prefs.thinkingMs === undefined ? DEFAULT_THINKING_MS : prefs.thinkingMs}
          options={THINKING_TIMES.map((t) => ({ value: t.ms, label: t.label }))}
        />
      </Section>

      {stripeReady() && !user.billingExempt && (
        <Section title="Card" note="For one-tap top-ups. Stripe keeps it; we never see the number.">
          <CardOnFile
            card={user.card ? cardLabel(user.card) : null}
            auto={!!prefs.autoTopUp}
            stopped={prefs.autoTopUpStopped}
            returnTo="/settings"
          />
        </Section>
      )}

      <Section title="More">
        <Links
          items={[
            { href: '/me', icon: 'person', label: 'About me' },
            {
              href: '/credit',
              icon: 'coin',
              label: 'Credit',
              detail: formatUsd(user.balanceMicros),
            },
            { href: '/invites', icon: 'link', label: 'Invite a friend' },
            { href: '/install', icon: 'share', label: 'Put it on your home screen' },
            ...(user.isAdmin
              ? [
                  { href: '/admin', icon: 'gear', label: 'Admin' },
                  { href: '/bakeoff', icon: 'flask', label: 'Bake-off' },
                ]
              : []),
          ]}
        />
      </Section>

      <div className="flex flex-col items-start gap-6">
        <form action={signOutAction}>
          <button type="submit" className="text-ink-soft underline underline-offset-4">
            Sign out
          </button>
        </form>
        <DeleteAccount balance={user.balanceMicros > 0 ? formatUsd(user.balanceMicros) : null} />
      </div>
    </Shell>
  );
}
