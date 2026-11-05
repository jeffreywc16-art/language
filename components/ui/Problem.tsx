// Showing a failure: one look, said where it happened (one-way-kit). The
// reason comes from the Result (lib/result.ts) in the warn ink, announced to
// a screen reader. The conversation screen is the exception by rule: it says
// nothing in the home language, so its failures are icons (talk/Lines.tsx).
// scripts/check-one-way.mjs keeps the warn ink on a reason and role="alert"
// in here; a whole screen that can't be shown is ProblemScreen.tsx.

/**
 * The way on from a save refused because it changed somewhere else since the
 * page opened (lib/result.ts stale()), worded the same in every one of Jack's
 * apps (Jack, 2026-11-05): Keep mine saves theirs over the newer version,
 * naming it, so a third change in between is refused again; Show the newer
 * one puts the newer version on screen with their words kept beside it
 * (components/ui/Mine.tsx).
 */
export type StaleChoices = { keep: () => void; show: () => void };

export function Problem({
  reason,
  again,
  stale,
  className = 'mt-2',
}: {
  reason: string | null | undefined;
  /** Where sending it again can help: a Try again beside the reason. */
  again?: () => void;
  stale?: StaleChoices;
  className?: string;
}) {
  if (!reason) return null;
  return (
    <div role="alert" className={className}>
      <p className="text-sm text-warn">{reason}</p>
      {again && (
        <button type="button" onClick={again} className="btn btn-quiet btn-sm mt-2">
          Try again
        </button>
      )}
      {stale && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={stale.keep} className="btn btn-sm">
            Keep mine
          </button>
          <button type="button" onClick={stale.show} className="btn btn-quiet btn-sm">
            Show the newer one
          </button>
        </div>
      )}
    </div>
  );
}
