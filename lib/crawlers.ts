// The crawlers that are told no, and the ones that are not, as on Jack's
// other sites (copied from jackjchen's app/lib/aiCrawlers.ts, 2026-11-05).
// Jack wants no crawlers on Blethery, but doesn't mind it being found: the two
// search engines and the link-preview fetchers are let in, everything else is
// refused by app/robots.ts, and the AI collectors by name too. A refusal, not
// a wall: the Vercel Firewall's AI Bots rule turns the known ones away at the
// edge before any of this runs.

/** The only crawlers let in: search, and the fetchers behind link previews. */
export const WELCOME_CRAWLERS = [
  'Googlebot',
  'Bingbot',
  'Twitterbot',
  'facebookexternalhit',
  'LinkedInBot',
  'Slackbot',
  'Discordbot',
  'WhatsApp',
  'TelegramBot',
];

/** Crawlers that collect for training corpora or answer engines. */
export const AI_CRAWLERS = [
  // OpenAI
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  // Anthropic
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'Claude-SearchBot',
  // Common Crawl, which feeds a great many training sets at once
  'CCBot',
  // Google and Apple: the training arms only, never the search crawlers
  'Google-Extended',
  'Applebot-Extended',
  // Answer engines
  'PerplexityBot',
  'Perplexity-User',
  'YouBot',
  // ByteDance, Amazon, Meta
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'meta-externalfetcher',
  'FacebookBot',
  // Others that publish a name and collect at scale
  'cohere-ai',
  'cohere-training-data-crawler',
  'Diffbot',
  'ImagesiftBot',
  'Omgilibot',
  'Omgili',
  'AI2Bot',
  'Timpibot',
  'Webzio-Extended',
  'PanguBot',
  'Kangaroo Bot',
  'img2dataset',
  'Scrapy',
];
