import type { Metadata, Viewport } from 'next';
import { Alegreya, IBM_Plex_Mono, Nunito } from 'next/font/google';
import DragonFlight from '@/components/ui/DragonFlight';
import RegisterSW from '@/components/ui/RegisterSW';
import UpdateBanner from '@/components/ui/UpdateBanner';
import { NavMemory } from '@/components/ui/BackLink';
import { brand } from '@/lib/brand';
import './globals.css';

// A storybook serif for the words you read (titles, the name, your friend's
// lines) and a round, chunky sans for the controls (Jack, 2026-11-04:
// "storybook mixed with Duolingo"); Blethery leaves the Literata and Plex of
// his other apps on purpose. Plex Mono stays for the few figures. CJK falls
// back to the phone's own fonts (globals.css).
const alegreya = Alegreya({
  variable: '--font-alegreya',
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '700', '800'],
  style: ['normal', 'italic'],
  display: 'swap',
});
const nunito = Nunito({
  variable: '--font-nunito',
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700', '800', '900'],
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  subsets: ['latin'],
  weight: ['400'],
  display: 'swap',
});

// Day or night by the clock, before anything paints; the status bar follows.
const PAPER_SCRIPT = `try{var h=new Date().getHours(),p=(h>=19||h<6)?"night":"day";document.documentElement.setAttribute("data-paper",p);var m=document.createElement("meta");m.name="theme-color";m.content=p==="night"?"#181b2e":"#fbf6ec";document.head.appendChild(m)}catch(e){}`;

export const metadata: Metadata = {
  title: brand.name,
  description: brand.tagline,
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: brand.name },
  icons: {
    icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="mul"
      suppressHydrationWarning
      className={`${alegreya.variable} ${nunito.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PAPER_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <RegisterSW />
        <NavMemory />
        <UpdateBanner build={process.env.APP_BUILD ?? null} />
        {children}
        <DragonFlight />
      </body>
    </html>
  );
}
