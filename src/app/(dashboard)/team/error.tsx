'use client';

import { ErrorFallback } from '@/components/error-boundary';

export default function TeamError({ reset }: { reset: () => void }) {
  return <ErrorFallback reset={reset} />;
}
