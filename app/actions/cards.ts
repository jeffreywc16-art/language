'use server';

import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { isLanguage } from '@/lib/languages';
import { removeCard, review, sitting } from '@/lib/cards/deck';

export type CardView = {
  id: string;
  phrase: string;
  sounds: string;
  cue: string;
  cueLanguage: string;
  isNew: boolean;
  /** Where it stood on the ladder when the sitting began; its review names it. */
  step: number;
};

function checkLang(code: string) {
  if (!isLanguage(code)) throw badRequest('Unknown language');
}

export const cardSitting = action(async (user, lang: string): Promise<CardView[]> => {
  checkLang(lang);
  return (await sitting(user.id, lang)).map((c) => ({
    id: c.id,
    phrase: c.phrase,
    sounds: c.sounds,
    cue: c.cue,
    cueLanguage: c.cueLanguage,
    isNew: !c.dueAt,
    step: c.step,
  }));
});

export const reviewCard = action(async (user, id: string, clean: boolean, from: number) => {
  await review(user, id, clean, from);
});

export const dropCard = action(async (user, id: string) => {
  await removeCard(user.id, id);
});
