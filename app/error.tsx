'use client';

import { PageError } from '@/components/ui/ProblemScreen';

// Whatever was unexpected while a screen opened (components/ui/ProblemScreen.tsx).
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <PageError reset={reset} />;
}
