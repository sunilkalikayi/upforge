'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeHoliday } from '@/actions/program';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Trash2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type HolidayRow = {
  id: string;
  date: string;
  description: string | null;
};

function RemoveHolidayButton({ holidayId }: { holidayId: string }) {
  const [isPending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const router = useRouter();

  function handleRemove() {
    startTransition(async () => {
      await removeHoliday(holidayId);
      setConfirmOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Remove holiday"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending}
        className="h-8 w-8 text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove Holiday"
        description="Remove this holiday? Attendance will be required on this date."
        confirmLabel="Remove"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleRemove}
      />
    </>
  );
}

function HolidayTable({
  holidays,
  canRemove,
}: {
  holidays: HolidayRow[];
  canRemove: boolean;
}) {
  return (
    <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Description</TableHead>
          {canRemove && <TableHead className="w-10" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {holidays.map((holiday) => (
          <TableRow key={holiday.id}>
            <TableCell>
              {new Date(holiday.date + 'T00:00:00').toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </TableCell>
            <TableCell>{holiday.description || '—'}</TableCell>
            {canRemove && (
              <TableCell>
                <RemoveHolidayButton holidayId={holiday.id} />
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}

export function HolidayList({
  upcoming,
  past,
}: {
  upcoming: HolidayRow[];
  past: HolidayRow[];
}) {
  if (upcoming.length === 0 && past.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No holidays added yet.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {upcoming.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">
            Upcoming & Today ({upcoming.length})
          </h3>
          <HolidayTable holidays={upcoming} canRemove={true} />
        </div>
      )}

      {past.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">
            Past ({past.length})
          </h3>
          <HolidayTable holidays={past} canRemove={false} />
        </div>
      )}
    </div>
  );
}
