import { db } from '@/lib/db';
import { holidays, programs } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

/** Returns today's date as YYYY-MM-DD string */
export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}

/** Returns current time as HH:MM string (24-hour format) */
export function getCurrentTime(): string {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** Checks if current time is before the given cutoff time (HH:MM format) */
export function isBeforeCutoff(cutoffTime: string): boolean {
  return getCurrentTime() < cutoffTime;
}

export type HolidayStatus = {
  isHoliday: boolean;
  reason?: string;
};

/** Checks if a given date is a holiday or weekend holiday for a program */
export async function checkHolidayStatus(
  programId: string,
  dateStr: string,
): Promise<HolidayStatus> {
  // Check explicit holidays
  const holiday = await db
    .select({ description: holidays.description })
    .from(holidays)
    .where(and(eq(holidays.programId, programId), eq(holidays.date, dateStr)))
    .limit(1);

  if (holiday.length > 0) {
    return {
      isHoliday: true,
      reason: holiday[0].description || 'Holiday',
    };
  }

  // Check weekend holidays
  const program = await db
    .select({
      saturdayHoliday: programs.saturdayHoliday,
      sundayHoliday: programs.sundayHoliday,
    })
    .from(programs)
    .where(eq(programs.id, programId))
    .limit(1);

  if (program.length === 0) {
    return { isHoliday: false };
  }

  const dayOfWeek = new Date(dateStr + 'T00:00:00').getDay(); // 0=Sun, 6=Sat

  if (dayOfWeek === 6 && program[0].saturdayHoliday) {
    return { isHoliday: true, reason: 'Saturday holiday' };
  }

  if (dayOfWeek === 0 && program[0].sundayHoliday) {
    return { isHoliday: true, reason: 'Sunday holiday' };
  }

  return { isHoliday: false };
}
