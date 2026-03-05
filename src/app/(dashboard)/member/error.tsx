'use client';

import { ErrorFallback } from '@/components/error-boundary';

export default function MemberError({ reset }: { reset: () => void }) {
  return <ErrorFallback reset={reset} />;
}
