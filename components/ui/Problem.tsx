// Showing a failure: one look, said where it happened (one-way-kit). The
// reason comes from the Result (lib/result.ts) in the warn ink, announced to
// a screen reader. The conversation screen is the exception by rule: it says
// nothing in the home language, so its failures are icons (talk/Lines.tsx).
// scripts/check-one-way.mjs keeps the warn ink on a reason and role="alert"
// in here; a whole screen that can't be shown is ProblemScreen.tsx.

export function Problem({
  reason,
  className = 'mt-2',
}: {
  reason: string | null | undefined;
  className?: string;
}) {
  if (!reason) return null;
  return (
    <p role="alert" className={`text-sm text-warn ${className}`}>
      {reason}
    </p>
  );
}
