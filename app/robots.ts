import type { MetadataRoute } from 'next';
import { AI_CRAWLERS, WELCOME_CRAWLERS } from '@/lib/crawlers';

// Search and link previews may read the public pages; invite links (each holds
// a private code) and the app's own routes are kept out. Everything else is
// refused (lib/crawlers.ts says why).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: WELCOME_CRAWLERS, allow: '/', disallow: ['/api/', '/i/', '/welcome'] },
      { userAgent: '*', disallow: '/' },
      { userAgent: AI_CRAWLERS, disallow: '/' },
    ],
  };
}
