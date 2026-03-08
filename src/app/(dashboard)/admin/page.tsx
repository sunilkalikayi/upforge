import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import {
  getPlatformOverview,
  getAllTeamsWithStats,
  getRecentTransactions,
  getRecentAttendance,
} from '@/lib/admin-queries';
import { toRupees } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, BookOpen, Users, Activity, AlertTriangle } from 'lucide-react';
import { TeamsTable } from '@/components/admin/teams-table';
import { RecentActivity } from '@/components/admin/recent-activity';

export default async function AdminDashboard() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const user = session.user as { id: string; role: string };
  if (user.role !== 'SUPER_ADMIN') redirect('/login');

  const [overview, teams, recentTxns, recentAttendance] = await Promise.all([
    getPlatformOverview(),
    getAllTeamsWithStats(),
    getRecentTransactions(20),
    getRecentAttendance(10),
  ]);

  const overviewCards = [
    {
      label: 'Total Teams',
      value: overview.totalTeams,
      icon: Building2,
    },
    {
      label: 'Total Programs',
      value: overview.totalPrograms,
      icon: BookOpen,
    },
    {
      label: 'Total Members',
      value: overview.totalMembers,
      icon: Users,
    },
    {
      label: 'Active Today',
      value: overview.teamsActiveToday,
      description: 'teams with attendance',
      icon: Activity,
    },
    {
      label: 'Penalties Today',
      value: toRupees(overview.penaltiesToday),
      description: 'total debits today',
      icon: AlertTriangle,
    },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Platform Overview</h2>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {overviewCards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <card.icon className="h-3.5 w-3.5" />
                {card.label}
              </CardDescription>
              <CardTitle className="text-2xl">{card.value}</CardTitle>
            </CardHeader>
            {card.description && (
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      <Tabs defaultValue="teams">
        <TabsList>
          <TabsTrigger value="teams">Teams</TabsTrigger>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="teams" className="mt-4">
          <TeamsTable teams={teams} />
        </TabsContent>
        <TabsContent value="activity" className="mt-4">
          <RecentActivity
            transactions={recentTxns}
            attendanceRecords={recentAttendance}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
