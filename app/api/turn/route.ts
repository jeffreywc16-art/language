import { route } from '@/lib/auth/wrap';
import { conversationOf } from '@/lib/talk/conversations';
import { runTurn } from '@/lib/talk/turn';
import { HttpError } from '@/lib/http';

export const maxDuration = 300;

// One turn, streamed back as lines of JSON (lib/talk/turn.ts lists the
// events). The clip arrives buffered; nothing streams audio through here.
export const POST = route(async (req, { user }) => {
  const form = await req.formData();
  const conversation = await conversationOf(user.id, String(form.get('conversationId') ?? ''));
  const audio = form.get('audio');
  const clip = audio instanceof Blob && audio.size > 0 ? audio : null;

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: Record<string, unknown>) =>
        controller.enqueue(enc.encode(JSON.stringify(o) + '\n'));
      try {
        await runTurn(user, conversation, clip, send);
      } catch (e) {
        // Basic mode resting for today shows as its own card, not a failure.
        const resting = e instanceof HttpError && e.status === 429;
        if (!resting) console.error('[turn]', e);
        send({
          t: 'error',
          stage: resting ? 'resting' : 'reply',
          message: e instanceof Error ? e.message : String(e),
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
});
