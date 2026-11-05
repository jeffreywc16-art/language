import localFont from 'next/font/local';

// The faces, from the repo's own files (assets/fonts): the same files
// next/font/google served at every build (fetched its way, byte for byte;
// fonts.json says where each came from), so the page looks the same, and a
// build no longer fails when Google doesn't answer (Protocol's and Studio's
// production builds, 2026-11-04). The fallback is sized to each face's
// metrics, so nothing shifts while a face arrives. Each file is variable and
// holds every weight in its name; each weight is declared on its own, as
// Google declared them, so a weight between them is drawn as it was.
//
// Blethery's storybook faces are its own (Alegreya for the words, Nunito for
// the controls; layout.tsx says why), and friends read accented letters
// (pinyin's ǎ, romaji's ō, a friend's ł), so each face also loads its
// latin-ext slice. next/font/local gives one family one set of files, so each
// slice is its own family, limited to its letters by unicode-range as
// Google's were (next/font reads only literals, so each range is written
// out). The extended slice comes first in the stack (globals.css) and has no
// fallback of its own: a sized fallback before it would catch those letters
// first.

export const alegreya = localFont({
  variable: '--font-alegreya',
  src: [
    { path: '../assets/fonts/alegreya-latin-500-800-normal.woff2', weight: '500', style: 'normal' },
    { path: '../assets/fonts/alegreya-latin-500-800-normal.woff2', weight: '700', style: 'normal' },
    { path: '../assets/fonts/alegreya-latin-500-800-normal.woff2', weight: '800', style: 'normal' },
    { path: '../assets/fonts/alegreya-latin-500-800-italic.woff2', weight: '500', style: 'italic' },
    { path: '../assets/fonts/alegreya-latin-500-800-italic.woff2', weight: '700', style: 'italic' },
    { path: '../assets/fonts/alegreya-latin-500-800-italic.woff2', weight: '800', style: 'italic' },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

export const alegreyaExt = localFont({
  variable: '--font-alegreya-ext',
  src: [
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-normal.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-normal.woff2',
      weight: '700',
      style: 'normal',
    },
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-normal.woff2',
      weight: '800',
      style: 'normal',
    },
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-italic.woff2',
      weight: '500',
      style: 'italic',
    },
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-italic.woff2',
      weight: '700',
      style: 'italic',
    },
    {
      path: '../assets/fonts/alegreya-latin-ext-500-800-italic.woff2',
      weight: '800',
      style: 'italic',
    },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
  display: 'swap',
  adjustFontFallback: false,
});

export const nunito = localFont({
  variable: '--font-nunito',
  src: [
    { path: '../assets/fonts/nunito-latin-600-900-normal.woff2', weight: '600', style: 'normal' },
    { path: '../assets/fonts/nunito-latin-600-900-normal.woff2', weight: '700', style: 'normal' },
    { path: '../assets/fonts/nunito-latin-600-900-normal.woff2', weight: '800', style: 'normal' },
    { path: '../assets/fonts/nunito-latin-600-900-normal.woff2', weight: '900', style: 'normal' },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  adjustFontFallback: 'Arial',
});

export const nunitoExt = localFont({
  variable: '--font-nunito-ext',
  src: [
    {
      path: '../assets/fonts/nunito-latin-ext-600-900-normal.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: '../assets/fonts/nunito-latin-ext-600-900-normal.woff2',
      weight: '700',
      style: 'normal',
    },
    {
      path: '../assets/fonts/nunito-latin-ext-600-900-normal.woff2',
      weight: '800',
      style: 'normal',
    },
    {
      path: '../assets/fonts/nunito-latin-ext-600-900-normal.woff2',
      weight: '900',
      style: 'normal',
    },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
  display: 'swap',
  adjustFontFallback: false,
});

export const plexMono = localFont({
  variable: '--font-plex-mono',
  src: [
    {
      path: '../assets/fonts/ibm-plex-mono-latin-400-normal.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  adjustFontFallback: 'Arial',
});

export const plexMonoExt = localFont({
  variable: '--font-plex-mono-ext',
  src: [
    {
      path: '../assets/fonts/ibm-plex-mono-latin-ext-400-normal.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
  display: 'swap',
  adjustFontFallback: false,
});
