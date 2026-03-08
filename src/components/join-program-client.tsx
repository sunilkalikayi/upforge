'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { joinProgramViaInvite } from '@/actions/program';
import { Button } from '@/components/ui/button';
import { CheckCircle } from 'lucide-react';

type JoinProgramClientProps = {
  inviteCode: string;
  alreadyEnrolled: boolean;
};

export function JoinProgramClient({
  inviteCode,
  alreadyEnrolled,
}: JoinProgramClientProps) {
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  if (alreadyEnrolled || joined) {
    return (
      <div className="space-y-2 text-center">
        <div className="flex items-center justify-center gap-2 text-success">
          <CheckCircle className="h-5 w-5" />
          <span className="font-medium">
            {joined ? 'Successfully enrolled!' : 'You are already enrolled in this program.'}
          </span>
        </div>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => router.push('/member')}
        >
          Go to My Programs
        </Button>
      </div>
    );
  }

  function handleJoin() {
    setError(null);
    startTransition(async () => {
      const result = await joinProgramViaInvite(inviteCode);
      if (result.error) {
        if (result.programId) {
          setJoined(true);
        } else {
          setError(result.error);
        }
      } else {
        setJoined(true);
      }
    });
  }

  return (
    <div className="space-y-2">
      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <Button className="w-full" onClick={handleJoin} disabled={isPending}>
        {isPending ? 'Joining...' : 'Join Program'}
      </Button>
    </div>
  );
}
