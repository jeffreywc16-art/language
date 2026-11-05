'use client';

import { useState, useTransition } from 'react';
import { finishOnboarding } from '@/app/actions/me';
import type { Learning } from '@/lib/people/learning';
import HomePick from '@/components/pages/languages/HomePick';
import LearningList from '@/components/pages/languages/LearningList';
import { Problem } from '@/components/ui/Problem';
import Done from '@/components/pages/welcome/Done';
import { settled } from '@/lib/result';
import { phoneZone } from '@/lib/day';
import PageHead from '@/components/ui/PageHead';

// First sign-in, one small question at a time (docs/design.md, Onboarding).
// The last question is optional; the install screen comes after saving.

const STEPS = 4;

export default function Welcome({
  firstName,
  home: initialHome,
}: {
  firstName: string;
  home: string;
}) {
  const [step, setStep] = useState(0);
  const [callName, setCallName] = useState(firstName);
  const [home, setHome] = useState(initialHome);
  const [learning, setLearning] = useState<Learning[]>([]);
  const [about, setAbout] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (step === STEPS) return <Done />;

  // A home language can't also be one they're learning.
  const pickHome = (code: string) => {
    setHome(code);
    setLearning((ls) => ls.filter((l) => l.code !== code));
  };

  const ready = [callName.trim().length > 0, !!home, learning.length > 0, true][step];

  function next() {
    setError(null);
    if (step < STEPS - 1) return setStep(step + 1);
    start(async () => {
      const r = await settled(
        finishOnboarding({
          callName,
          home,
          learning,
          about,
          timeZone: phoneZone(),
        }),
      );
      if (r.ok) setStep(STEPS);
      else setError(r.reason);
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* How far along: one chunky bar that springs forward with each answer. */}
      <div className="h-4 rounded-full bg-sunk" aria-hidden>
        <div
          className="relative h-full rounded-full bg-accent transition-[width] duration-500 ease-[var(--ease-spring)]"
          style={{ width: `${((step + 1) / STEPS) * 100}%` }}
        >
          <span className="absolute inset-x-3 top-1 h-1 rounded-full bg-white/30" />
        </div>
      </div>

      {step === 0 && (
        <Question title="What should your friend call you?">
          <input
            autoFocus
            value={callName}
            onChange={(e) => setCallName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ready && next()}
            maxLength={60}
            className="field w-full text-lg"
          />
        </Question>
      )}
      {step === 1 && (
        <Question
          title="What language do you speak at home?"
          note="Your practice cards will prompt you in this one."
        >
          <HomePick value={home} onChange={pickHome} />
        </Question>
      )}
      {step === 2 && (
        <Question
          title="Which languages do you want to speak?"
          note="Pick one or more. For each, say how you're doing in your own words."
        >
          <LearningList home={home} value={learning} onChange={setLearning} />
        </Question>
      )}
      {step === 3 && (
        <Question
          title="Anything your friend should know about you?"
          note="Work, family, what you love, why you're learning. Optional, and you can change it later."
        >
          <textarea
            autoFocus
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            rows={6}
            maxLength={2000}
            className="field w-full"
          />
        </Question>
      )}

      <Problem reason={error} />
      <div className="mt-auto flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="h-12 px-4 text-ink-faint"
          >
            Back
          </button>
        )}
        <button
          type="button"
          onClick={next}
          disabled={!ready || pending}
          className="btn ml-auto px-8"
        >
          {pending
            ? 'Saving…'
            : step === STEPS - 1
              ? about.trim()
                ? 'Finish'
                : 'Skip and finish'
              : 'Next'}
        </button>
      </div>
    </div>
  );
}

function Question({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <PageHead title={title} />
        {note && <p className="mt-2 text-ink-soft">{note}</p>}
      </div>
      {children}
    </div>
  );
}
