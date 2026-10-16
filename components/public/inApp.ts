// Browser sniffing for the invite and install pages. Google refuses sign-in
// inside the browsers that chat and social apps open links in
// ("disallowed_useragent"), and those browsers can't install a web app either,
// so both pages tell people to open the link in Safari or Chrome instead.

// WhatsApp, Instagram, Facebook and Messenger, Line, WeChat, TikTok, Snapchat,
// LinkedIn, X/Twitter, and any Android WebView ("; wv)"). Case matters: " Line/"
// is LINE's marker, and lowercase "line" turns up in ordinary user agents.
const IN_APP =
  /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Messenger| Line\/|MicroMessenger|musical_ly|BytedanceWebview|TikTok|Snapchat|LinkedInApp|Twitter|; wv\)/;

export const isInAppBrowser = (ua: string) => IN_APP.test(ua);

/** iPhone and iPad, including iPadOS, which reports itself as a Mac with a touch screen. */
export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Opened from the home screen rather than in a browser tab. */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** For useSyncExternalStore: the browser never changes under a page, so there's nothing to subscribe to. */
export const noSubscribe = () => () => {};
