'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

type MemberAttendanceCalendarProps = {
  month: number;
  year: number;
  today: string;
  records: Record<string, 'PRESENT' | 'ABSENT'>;
  holidayMap: Record<string, string>;
  saturdayHoliday: boolean;
  sundayHoliday: boolean;
  programId: string;
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function MemberAttendanceCalendar({
  month,
  year,
  today,
  records,
  holidayMap,
  saturdayHoliday,
  sundayHoliday,
  programId,
}: MemberAttendanceCalendarProps) {
  const router = useRouter();

  const firstDayOfMonth = new Date(year, month - 1, 1);
  const startDayOfWeek = firstDayOfMonth.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();

  function goToMonth(m: number, y: number) {
    router.push(`/member?program=${programId}&month=${m}&year=${y}`);
  }

  function prevMonth() {
    if (month === 1) goToMonth(12, year - 1);
    else goToMonth(month - 1, year);
  }

  function nextMonth() {
    if (month === 12) goToMonth(1, year + 1);
    else goToMonth(month + 1, year);
  }

  const cells: Array<{
    day: number;
    dateStr: string;
    isToday: boolean;
    isFuture: boolean;
    isHoliday: boolean;
    isWeekendHoliday: boolean;
    holidayLabel?: string;
    status?: 'PRESENT' | 'ABSENT';
  }> = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayOfWeek = new Date(year, month - 1, d).getDay();
    const isToday = dateStr === today;
    const isFuture = dateStr > today;
    const isExplicitHoliday = dateStr in holidayMap;
    const isWeekendHoliday =
      (dayOfWeek === 6 && saturdayHoliday) ||
      (dayOfWeek === 0 && sundayHoliday);

    let holidayLabel: string | undefined;
    if (isExplicitHoliday) {
      holidayLabel = holidayMap[dateStr];
    } else if (dayOfWeek === 6 && saturdayHoliday) {
      holidayLabel = 'Sat Off';
    } else if (dayOfWeek === 0 && sundayHoliday) {
      holidayLabel = 'Sun Off';
    }

    cells.push({
      day: d,
      dateStr,
      isToday,
      isFuture,
      isHoliday: isExplicitHoliday,
      isWeekendHoliday,
      holidayLabel,
      status: records[dateStr],
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="icon" aria-label="Previous month" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="text-lg font-semibold">
          {MONTH_NAMES[month - 1]} {year}
        </h3>
        <Button variant="outline" size="icon" aria-label="Next month" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Card>
        <CardContent className="p-2 sm:p-4">
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAY_NAMES.map((name) => (
              <div
                key={name}
                className="text-center text-xs font-medium text-muted-foreground py-2"
              >
                {name}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: startDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="h-16" />
            ))}

            {cells.map((cell) => {
              const isOff = cell.isHoliday || cell.isWeekendHoliday;

              return (
                <div
                  key={cell.day}
                  className={cn(
                    'h-16 rounded-md border p-1.5 text-left text-xs',
                    'flex flex-col justify-between',
                    cell.isToday && 'border-primary ring-1 ring-primary',
                    cell.isFuture && 'opacity-40',
                    isOff && !cell.isFuture && 'bg-muted/50',
                    !isOff && !cell.isFuture && cell.status === 'PRESENT' &&
                      'bg-green-50 dark:bg-green-950/30',
                    !isOff && !cell.isFuture && cell.status === 'ABSENT' &&
                      'bg-red-50 dark:bg-red-950/30',
                  )}
                >
                  <span
                    className={cn(
                      'font-medium',
                      cell.isToday && 'text-primary',
                    )}
                  >
                    {cell.day}
                  </span>

                  {isOff && !cell.isFuture ? (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {cell.holidayLabel}
                    </span>
                  ) : cell.status === 'PRESENT' ? (
                    <Badge
                      variant="secondary"
                      className="text-[9px] px-1 py-0 h-4 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                    >
                      Present
                    </Badge>
                  ) : cell.status === 'ABSENT' ? (
                    <Badge
                      variant="destructive"
                      className="text-[9px] px-1 py-0 h-4"
                    >
                      Absent
                    </Badge>
                  ) : cell.isToday ? (
                    <Badge
                      variant="outline"
                      className="text-[9px] px-1 py-0 h-4"
                    >
                      Today
                    </Badge>
                  ) : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
