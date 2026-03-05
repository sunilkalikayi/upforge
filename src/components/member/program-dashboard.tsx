import { getTodayString } from '@/lib/attendance';
import { toRupees } from '@/lib/utils';
import {
  getMemberTodayStatus,
  getMemberMonthAttendance,
  getMemberTransactions,
  type MemberEnrollment,
} from '@/lib/member-queries';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MemberAttendanceCalendar } from '@/components/member/member-attendance-calendar';
import { MemberTransactionTable } from '@/components/member/member-transaction-table';

type Props = {
  enrollment: MemberEnrollment;
  month: number;
  year: number;
};

export async function MemberProgramDashboard({
  enrollment,
  month,
  year,
}: Props) {
  const today = getTodayString();
  const paymentActive = enrollment.depositAmount > 0;

  const [todayStatus, monthData, txns] = await Promise.all([
    getMemberTodayStatus(
      enrollment.programMemberId,
      enrollment.programId,
      today,
    ),
    getMemberMonthAttendance(
      enrollment.programMemberId,
      enrollment.programId,
      month,
      year,
    ),
    paymentActive
      ? getMemberTransactions(enrollment.programMemberId)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      {/* A. Program Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{enrollment.programName}</CardTitle>
          <CardDescription>
            {enrollment.teamName} &middot; Admin: {enrollment.adminName}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* B. Today's Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Today&apos;s Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {todayStatus.isHoliday ? (
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="bg-muted text-muted-foreground"
              >
                Holiday
              </Badge>
              <span className="text-sm text-muted-foreground">
                {todayStatus.holidayReason}
              </span>
            </div>
          ) : todayStatus.attendanceStatus === 'PRESENT' ? (
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              >
                Present
              </Badge>
              <span className="text-sm text-muted-foreground">
                You have been marked present today.
              </span>
            </div>
          ) : todayStatus.attendanceStatus === 'ABSENT' ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="destructive">Absent</Badge>
                <span className="text-sm text-muted-foreground">
                  You have been marked absent today.
                </span>
              </div>
              {paymentActive && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {toRupees(enrollment.penaltyAmount)} has been deducted from
                  your deposit.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Badge variant="outline">Not yet marked</Badge>
              <span className="text-sm text-muted-foreground">
                Attendance has not been recorded yet.
              </span>
            </div>
          )}

          {todayStatus.schedule && (
            <div className="mt-3 rounded-md border p-3">
              <p className="text-sm font-medium">
                Today&apos;s Schedule: {todayStatus.schedule.title}
              </p>
              {todayStatus.schedule.description && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {todayStatus.schedule.description}
                </p>
              )}
              {todayStatus.schedule.items.length > 0 && (
                <ol className="mt-2 list-inside list-decimal space-y-0.5 text-sm text-muted-foreground">
                  {todayStatus.schedule.items.map((item, i) => (
                    <li key={i}>{item.title}</li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* C. Attendance Stats + Calendar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Attendance</CardTitle>
          <CardDescription>
            {monthData.stats.present} present, {monthData.stats.absent} absent
            {monthData.stats.holidays > 0 &&
              `, ${monthData.stats.holidays} holiday${monthData.stats.holidays !== 1 ? 's' : ''}`}
            {' — '}
            {monthData.stats.percentage}% attendance
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MemberAttendanceCalendar
            month={month}
            year={year}
            today={today}
            records={monthData.records}
            holidayMap={monthData.holidayMap}
            saturdayHoliday={enrollment.saturdayHoliday}
            sundayHoliday={enrollment.sundayHoliday}
            programId={enrollment.programId}
          />
        </CardContent>
      </Card>

      {/* D. Financial Summary (conditional) */}
      {paymentActive && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Deposit Required</CardDescription>
              <CardTitle className="text-xl">
                {toRupees(enrollment.depositAmount)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Deposit Received</CardDescription>
              <CardTitle className="text-xl">
                {toRupees(enrollment.totalReceived)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Current Balance</CardDescription>
              <CardTitle
                className={`text-xl ${
                  enrollment.currentBalance < 0
                    ? 'text-red-600 dark:text-red-400'
                    : ''
                }`}
              >
                {toRupees(enrollment.currentBalance)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      {/* E. Transaction History (conditional) */}
      {paymentActive && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Transaction History</CardTitle>
          </CardHeader>
          <CardContent>
            <MemberTransactionTable transactions={txns} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
