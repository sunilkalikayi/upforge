'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type AttendanceCalendarProps = {
  month: number;
  year: number;
  today: string;
  dailySummary: Record<string, { present: number; absent: number }>;
  holidayMap: Record<string, string>;
  saturdayHoliday: boolean;
  sundayHoliday: boolean;
  cutoffTime: string;
  totalMembers: number;
  programId: string;
  detailsByDate: Record<
    string,
    Array<{ memberName: string; status: string }>
  >;
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function AttendanceCalendar({
  month,
  year,
  today,
  dailySummary,
  holidayMap,
  saturdayHoliday,
  sundayHoliday,
  cutoffTime,
  totalMembers,
  programId,
  detailsByDate,
}: AttendanceCalendarProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Build calendar grid
  const firstDayOfMonth = new Date(year, month - 1, 1);
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month, 0).getDate();

  // Navigate months
  function goToMonth(m: number, y: number) {
    router.push(
      `/team/programs/${programId}/attendance/history?month=${m}&year=${y}`,
    );
  }

  function prevMonth() {
    if (month === 1) {
      goToMonth(12, year - 1);
    } else {
      goToMonth(month - 1, year);
    }
  }

  function nextMonth() {
    if (month === 12) {
      goToMonth(1, year + 1);
    } else {
      goToMonth(month + 1, year);
    }
  }

  // Build cells
  const cells: Array<{
    day: number;
    dateStr: string;
    isToday: boolean;
    isFuture: boolean;
    isHoliday: boolean;
    isWeekendHoliday: boolean;
    holidayLabel?: string;
    summary?: { present: number; absent: number };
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
      summary: dailySummary[dateStr],
    });
  }

  // Detail panel data
  const detailData = selectedDate ? detailsByDate[selectedDate] : null;

  return (
    <div className="space-y-4">
      {/* Month navigation */}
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

      {/* Calendar grid */}
      <Card>
        <CardContent className="p-2 sm:p-4">
          {/* Day headers */}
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

          {/* Calendar cells */}
          <div className="grid grid-cols-7 gap-1">
            {/* Empty cells for offset */}
            {Array.from({ length: startDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20" />
            ))}

            {/* Day cells */}
            {cells.map((cell) => {
              const isOff = cell.isHoliday || cell.isWeekendHoliday;
              const hasData = !!cell.summary;
              const canClick =
                hasData && !cell.isFuture;

              return (
                <button
                  key={cell.day}
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setSelectedDate(cell.dateStr)}
                  className={cn(
                    'h-20 rounded-md border p-1.5 text-left text-xs transition-colors',
                    'flex flex-col justify-between',
                    cell.isToday && 'border-primary ring-1 ring-primary',
                    cell.isFuture && 'opacity-40',
                    isOff && !cell.isFuture && 'bg-muted/50',
                    canClick && 'hover:bg-accent cursor-pointer',
                    !canClick && 'cursor-default',
                    selectedDate === cell.dateStr && 'bg-accent',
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
                  ) : cell.summary ? (
                    <div className="flex gap-1">
                      <span className="text-[10px] text-green-600">
                        {cell.summary.present}P
                      </span>
                      <span className="text-[10px] text-red-600">
                        {cell.summary.absent}A
                      </span>
                    </div>
                  ) : cell.isToday ? (
                    <Badge
                      variant="outline"
                      className="text-[9px] px-1 py-0 h-4"
                    >
                      Today
                    </Badge>
                  ) : null}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Detail panel */}
      {selectedDate && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold">
                Attendance — {selectedDate}
              </h4>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close detail panel"
                onClick={() => setSelectedDate(null)}
                className="h-7 w-7"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {detailData && detailData.length > 0 ? (
              <div className="space-y-1.5">
                {detailData.map((d, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm"
                  >
                    <span>{d.memberName}</span>
                    <Badge
                      variant={
                        d.status === 'PRESENT' ? 'secondary' : 'destructive'
                      }
                      className={
                        d.status === 'PRESENT'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : ''
                      }
                    >
                      {d.status === 'PRESENT' ? 'Present' : 'Absent'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No attendance records for this date.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
