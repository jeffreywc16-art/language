import { route } from '@/lib/auth/wrap';
import { keepCard } from '@/lib/stripe/cards';

// Stripe's card setup page sends them back here: keep the card now, so it
// shows at once (the webhook does the same if they never come back), then go
// on to where they started.
export const GET = route(async (req, { user }) => {
  const url = new URL(req.url);
  const session = url.searchParams.get('session');
  const to = url.searchParams.get('to');
  if (session) await keepCard(session, user.id);
  // A plain redirect response: next/navigation's redirect() throws, and the wrapper would turn that into a 500.
  const next = to && ['/welcome', '/settings', '/credit'].includes(to) ? to : '/settings';
  return Response.redirect(new URL(next, url), 303);
});
