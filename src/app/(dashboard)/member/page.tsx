import { auth } from '@/lib/auth/config';

import { redirect } from 'next/navigation';
import {
  getMemberEnrollments,
  getMemberMonthAttendance,
} from '@/lib/member-queries';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { MemberProgramDashboard } from '@/components/member/program-dashboard';
import { MemberSummaryTable } from '@/components/member/summary-table';
import { ProgramSelector } from '@/components/member/program-selector';

export default async function MemberDashboard({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ program?: string; month?: string; year?: string }>;
}>) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const params = await searchParams;
  const enrollments = await getMemberEnrollments(session.user.id);

  // Empty state — no enrollments
  if (enrollments.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">Member Dashboard</h2>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              You are not enrolled in any programs yet. Contact your team admin
              to get enrolled.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Determine selected program
  const selectedId = params.program ?? enrollments[0].programId;
  const selectedEnrollment =
    enrollments.find((e) => e.programId === selectedId) ?? enrollments[0];

  // Parse month/year for calendar
  const now = new Date();
  const month = params.month ? Number.parseInt(params.month, 10) : now.getMonth() + 1;
  const year = params.year ? Number.parseInt(params.year, 10) : now.getFullYear();

  const isMultiProgram = enrollments.length > 1;

  // For summary table — fetch current month stats for all enrollments
  let summaryRows: {
    teamName: string;
    programName: string;
    present: number;
    absent: number;
    percentage: number;
    depositAmount: number;
    currentBalance: number;
  }[] = [];

  if (isMultiProgram) {
    const statsPromises = enrollments.map(async (e) => {
      const data = await getMemberMonthAttendance(
        e.programMemberId,
        e.programId,
        now.getMonth() + 1,
        now.getFullYear(),
      );
      return {
        teamName: e.teamName,
        programName: e.programName,
        present: data.stats.present,
        absent: data.stats.absent,
        percentage: data.stats.percentage,
        depositAmount: e.depositAmount,
        currentBalance: e.currentBalance,
      };
    });
    summaryRows = await Promise.all(statsPromises);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold">Member Dashboard</h2>
        {isMultiProgram && (
          <ProgramSelector
            enrollments={enrollments.map((e) => ({
              programId: e.programId,
              programName: e.programName,
              teamName: e.teamName,
            }))}
            selectedProgramId={selectedEnrollment.programId}
          />
        )}
      </div>

      {isMultiProgram ? (
        <Tabs defaultValue="dashboard">
          <TabsList>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="summary">Summary</TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard" className="mt-4">
            <MemberProgramDashboard
              enrollment={selectedEnrollment}
              month={month}
              year={year}
            />
          </TabsContent>
          <TabsContent value="summary" className="mt-4">
            <MemberSummaryTable rows={summaryRows} />
          </TabsContent>
        </Tabs>
      ) : (
        <MemberProgramDashboard
          enrollment={selectedEnrollment}
          month={month}
          year={year}
        />
      )}
    </div>
  );
}
