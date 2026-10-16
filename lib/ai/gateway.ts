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

/**
 * Keeps reasoning models quick: gpt-oss reasons by default, and a friend
 * answering in one breath needs little. Only for OpenAI's models: passed to
 * Claude through the gateway, the same option switched on extended thinking
 * (4,752 thinking tokens and 37 s for a one-line reply, 2026-10-15).
 */
export const quick = (model: string): Record<string, { reasoningEffort: string }> =>
  model.startsWith('openai/') ? { openai: { reasoningEffort: 'low' } } : {};
