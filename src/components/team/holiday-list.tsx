'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeHoliday } from '@/actions/program';
import { Button } from '@/components/ui/button';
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
  const router = useRouter();

  function handleRemove() {
    if (!confirm('Remove this holiday?')) return;

    startTransition(async () => {
      await removeHoliday(holidayId);
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Remove holiday"
      onClick={handleRemove}
      disabled={isPending}
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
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
