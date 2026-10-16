import 'server-only';
import { createGateway } from '@ai-sdk/gateway';
import { getVercelOidcToken } from '@vercel/oidc';

// Everything that goes through the Vercel AI Gateway: the partner, the
// gateway transcribers and the gateway voices. On Vercel the project's own
// identity token authenticates; locally it comes from `vercel env pull`.

export async function gateway() {
  let apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) {
    try {
      apiKey = await getVercelOidcToken();
    } catch {
      apiKey = process.env.VERCEL_OIDC_TOKEN;
    }
  }
  if (!apiKey) throw new Error('No AI Gateway credentials (AI_GATEWAY_API_KEY or Vercel OIDC).');
  return createGateway({ apiKey });
}
