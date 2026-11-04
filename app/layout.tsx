import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, Literata } from 'next/font/google';
import RegisterSW from '@/components/ui/RegisterSW';
import UpdateBanner from '@/components/ui/UpdateBanner';
import { NavMemory } from '@/components/ui/BackLink';
import { brand } from '@/lib/brand';
import './globals.css';

// The three faces shared with Jack's other apps. CJK falls back to the
// phone's own fonts (globals.css).
const literata = Literata({
  variable: '--font-literata',
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500'],
  display: 'swap',
});
const plexSans = IBM_Plex_Sans({
  variable: '--font-plex-sans',
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  subsets: ['latin'],
  weight: ['400'],
  display: 'swap',
});

// Day or night by the clock, before anything paints; the status bar follows.
const PAPER_SCRIPT = `try{var h=new Date().getHours(),p=(h>=19||h<6)?"night":"day";document.documentElement.setAttribute("data-paper",p);var m=document.createElement("meta");m.name="theme-color";m.content=p==="night"?"#13120f":"#f3eee5";document.head.appendChild(m)}catch(e){}`;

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
      className={`${literata.variable} ${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PAPER_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <RegisterSW />
        <NavMemory />
        <UpdateBanner build={process.env.APP_BUILD ?? null} />
        {children}
      </body>
    </html>
  );
}
