'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteScheduleEntry } from '@/actions/schedule';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2 } from 'lucide-react';
import { EditScheduleDialog } from '@/components/team/edit-schedule-dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from 'sonner';

type ScheduleEntry = {
  id: string;
  date: string;
  title: string;
  description: string | null;
  items: { id: string; title: string; sortOrder: number }[];
};

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isToday(dateStr: string) {
  return dateStr === new Date().toISOString().split('T')[0];
}

function DeleteScheduleButton({ scheduleId }: { scheduleId: string }) {
  const [isPending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const router = useRouter();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteScheduleEntry(scheduleId);
      if (result.error) {
        toast.error(result.error);
      }
      setConfirmOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Delete schedule entry"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending}
        className="h-8 w-8 text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete Schedule Entry"
        description="Delete this schedule entry? This cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}

export function ScheduleList({
  entries,
  programId,
}: {
  entries: ScheduleEntry[];
  programId: string;
}) {
  if (entries.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No schedule entries for this month.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <Card key={entry.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {formatDate(entry.date)}
                  </span>
                  {isToday(entry.date) && (
                    <Badge variant="secondary">Today</Badge>
                  )}
                </div>
                <CardTitle className="text-base">{entry.title}</CardTitle>
              </div>
              <div className="flex gap-1">
                <EditScheduleDialog entry={entry} />
                <DeleteScheduleButton scheduleId={entry.id} />
              </div>
            </div>
          </CardHeader>
          {(entry.description || entry.items.length > 0) && (
            <CardContent className="pt-0">
              {entry.description && (
                <p className="mb-2 text-sm text-muted-foreground">
                  {entry.description}
                </p>
              )}
              {entry.items.length > 0 && (
                <ol className="list-inside list-decimal space-y-1 text-sm">
                  {entry.items
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((item) => (
                      <li key={item.id}>{item.title}</li>
                    ))}
                </ol>
              )}
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
}
