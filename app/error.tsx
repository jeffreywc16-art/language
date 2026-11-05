'use client';

import { PageError } from '@/components/ui/ProblemScreen';

// Whatever was unexpected while a screen opened (components/ui/ProblemScreen.tsx).
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PageError digest={error.digest} reset={reset} />;
}
