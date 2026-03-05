'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { toRupees } from '@/lib/utils';

type Transaction = Readonly<{
  id: string;
  date: string;
  teamName: string;
  programName: string;
  memberName: string;
  type: string;
  amount: number;
  balanceAfter: number;
}>;

type AttendanceRecord = Readonly<{
  id: string;
  date: string;
  teamName: string;
  programName: string;
  memberName: string;
  status: string;
}>;

export function RecentActivity({
  transactions,
  attendanceRecords,
}: Readonly<{
  transactions: Transaction[];
  attendanceRecords: AttendanceRecord[];
}>) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-lg font-semibold">
          Recent Transactions ({transactions.length})
        </h3>
        {transactions.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No transactions yet.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-muted-foreground">
                      {tx.date}
                    </TableCell>
                    <TableCell>{tx.teamName}</TableCell>
                    <TableCell>{tx.programName}</TableCell>
                    <TableCell>{tx.memberName}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tx.type === 'DEBIT' ? 'destructive' : 'secondary'
                        }
                      >
                        {tx.type}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={
                        tx.type === 'DEBIT'
                          ? 'text-destructive'
                          : 'text-green-600'
                      }
                    >
                      {tx.type === 'DEBIT' ? '-' : '+'}
                      {toRupees(tx.amount)}
                    </TableCell>
                    <TableCell>{toRupees(tx.balanceAfter)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-lg font-semibold">
          Recent Attendance ({attendanceRecords.length})
        </h3>
        {attendanceRecords.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No attendance records yet.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Member</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="text-muted-foreground">
                      {record.date}
                    </TableCell>
                    <TableCell>{record.teamName}</TableCell>
                    <TableCell>{record.programName}</TableCell>
                    <TableCell>{record.memberName}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          record.status === 'ABSENT'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {record.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </div>
  );
}
