'use server';

import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { isLanguage } from '@/lib/languages';
import { deck, removeCard, review, sitting, standing } from '@/lib/cards/deck';

export type CardView = {
  id: string;
  phrase: string;
  sounds: string;
  cue: string;
  cueLanguage: string;
  isNew: boolean;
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
  }));
});

export const reviewCard = action(async (user, id: string, clean: boolean) => {
  await review(user.id, id, clean);
});

export type DeckCard = {
  id: string;
  phrase: string;
  sounds: string;
  cue: string;
  cueLanguage: string;
  standing: 'new' | 'learning' | 'solid';
};

export const deckOf = action(async (user, lang: string): Promise<DeckCard[]> => {
  checkLang(lang);
  return (await deck(user.id, lang)).map((c) => ({
    id: c.id,
    phrase: c.phrase,
    sounds: c.sounds,
    cue: c.cue,
    cueLanguage: c.cueLanguage,
    standing: standing(c),
  }));
});

export const dropCard = action(async (user, id: string) => {
  await removeCard(user.id, id);
});
