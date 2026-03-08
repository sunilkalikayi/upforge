'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { regenerateInviteCode } from '@/actions/program';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Copy, Check, RefreshCw } from 'lucide-react';

type InviteLinkSectionProps = {
  programId: string;
  inviteCode: string | null;
};

export function InviteLinkSection({
  programId,
  inviteCode: initialCode,
}: InviteLinkSectionProps) {
  const [inviteCode, setInviteCode] = useState(initialCode);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const inviteUrl = inviteCode
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/join/${inviteCode}`
    : '';

  async function handleCopy() {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleRegenerate() {
    startTransition(async () => {
      const result = await regenerateInviteCode(programId);
      if (result.inviteCode) {
        setInviteCode(result.inviteCode);
        router.refresh();
      }
    });
  }

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle className="text-lg">Invite Link</CardTitle>
        <CardDescription>
          Share this link with members so they can join this program
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {inviteCode ? (
          <>
            <div className="flex gap-2">
              <Input value={inviteUrl} readOnly className="text-sm" />
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopy}
                aria-label="Copy invite link"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-success" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenerate}
              disabled={isPending}
              className="gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
              {isPending ? 'Regenerating...' : 'Regenerate Link'}
            </Button>
          </>
        ) : (
          <Button
            onClick={handleRegenerate}
            disabled={isPending}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
            {isPending ? 'Generating...' : 'Generate Invite Link'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
