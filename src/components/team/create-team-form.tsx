'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createTeam } from '@/actions/team';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function CreateTeamForm() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createTeam(formData);
      if (result.error) {
        setError(result.error);
      } else {
        router.push('/team');
      }
    });
  }

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Create your team</CardTitle>
        <CardDescription>
          Give your team a name to get started
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="name">Team Name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="e.g. JavaScript Bootcamp"
              required
              minLength={2}
              maxLength={100}
              disabled={isPending}
              autoFocus
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Creating team...' : 'Create Team'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
