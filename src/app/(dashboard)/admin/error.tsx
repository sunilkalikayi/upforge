'use client';

import { ErrorFallback } from '@/components/error-boundary';

export default function AdminError({ reset }: { reset: () => void }) {
  return <ErrorFallback reset={reset} />;
}
