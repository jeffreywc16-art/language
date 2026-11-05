'use server';

import { revalidatePath } from 'next/cache';
import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { isPartner, transcribersFor } from '@/lib/ai/catalog';
import { learningOf } from '@/lib/people/learning';
import { languageOf, isLanguage } from '@/lib/languages';
import { THINKING_TIMES, type Prefs } from '@/lib/ai/prefs';
import type { Learning } from '@/lib/people/learning';
import {
  finishedOnboarding,
  saveCallName,
  saveLanguages,
  saveMemory,
  savePrefs,
} from '@/lib/people/profile';
import { deleteAccount } from '@/lib/people/remove';
import { signOut } from '@/auth';

export type Onboarding = {
  callName: string;
  home: string;
  learning: Learning[];
  about: string;
  timeZone: string;
};

export const finishOnboarding = action(async (user, o: Onboarding) => {
  await saveCallName(user.id, o.callName);
  await saveLanguages(user.id, o.home, o.learning);
  await finishedOnboarding(user, o.timeZone, o.about.trim());
  revalidatePath('/', 'layout');
});

export const updateName = action(async (user, callName: string) => {
  await saveCallName(user.id, callName);
  revalidatePath('/settings');
});

export const updateLanguages = action(
  async (user, home: string, learning: Learning[], was: { home: string; learning: Learning[] }) => {
    if (!was || typeof was.home !== 'string' || !Array.isArray(was.learning))
      throw badRequest('Missing the languages this replaces');
    const saved = await saveLanguages(user.id, home, learning, was);
    revalidatePath('/', 'layout');
    return saved;
  },
);

export const updateMemory = action(async (user, memory: string, was: string) => {
  await saveMemory(user.id, memory, was);
  revalidatePath('/me');
});

/** Only choices the catalog offers; a voice only from the language's own list. */
export const updatePrefs = action(async (user, patch: Prefs) => {
  const clean: Prefs = {};
  if (patch.transcriber !== undefined) {
    const codes = [user.homeLanguage, ...(await learningOf(user.id)).map((l) => l.code)];
    if (!transcribersFor(codes).some((t) => t.id === patch.transcriber))
      throw badRequest('That transcriber doesn’t handle one of your languages');
    clean.transcriber = patch.transcriber;
  }
  if (patch.partner !== undefined) {
    if (!isPartner(patch.partner)) throw badRequest('Unknown partner');
    clean.partner = patch.partner;
  }
  if (patch.voices) {
    const voices = { ...user.prefs.voices };
    for (const [code, pick] of Object.entries(patch.voices)) {
      if (!isLanguage(code) || !languageOf(code).voices.some((v) => v.voice === pick.voice))
        throw badRequest('Unknown voice');
      voices[code] = pick;
    }
    clean.voices = voices;
  }
  if (patch.thinkingMs !== undefined) {
    if (!THINKING_TIMES.some((t) => t.ms === patch.thinkingMs))
      throw badRequest('Unknown thinking time');
    clean.thinkingMs = patch.thinkingMs;
  }
  await savePrefs(user.id, clean);
  revalidatePath('/settings');
});

export const deleteMe = action(async (user) => {
  await deleteAccount(user.id);
  await signOut({ redirectTo: '/' });
});
