'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { markAttendance, bulkMarkPresent, bulkMarkAbsent } from '@/actions/attendance';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { CalendarX, Lock, CheckCircle, XCircle, Users } from 'lucide-react';
import { toRupees } from '@/lib/utils';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';

type AttendanceMemberRow = {
  programMemberId: string;
  memberName: string;
  memberEmail: string;
  currentBalance: number;
  status: 'PRESENT' | 'ABSENT' | null;
};

type AttendanceMarkerProps = {
  members: AttendanceMemberRow[];
  programId: string;
  depositAmount: number;
  penaltyAmount: number;
  cutoffTime: string;
  isHoliday: boolean;
  holidayReason?: string;
  isAfterCutoff: boolean;
};

export function AttendanceMarker({
  members,
  programId,
  depositAmount,
  penaltyAmount,
  cutoffTime,
  isHoliday,
  holidayReason,
  isAfterCutoff,
}: AttendanceMarkerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [bulkAbsentOpen, setBulkAbsentOpen] = useState(false);

  const paymentActive = depositAmount > 0;
  const isReadOnly = isHoliday || isAfterCutoff;

  const presentCount = members.filter((m) => m.status === 'PRESENT').length;
  const absentCount = members.filter((m) => m.status === 'ABSENT').length;
  const unmarkedCount = members.filter((m) => m.status === null).length;

  function handleMark(programMemberId: string, status: 'PRESENT' | 'ABSENT') {
    startTransition(async () => {
      const result = await markAttendance(programMemberId, status);
      if (result.error) {
        toast.error(result.error);
      }
      router.refresh();
    });
  }

  function handleBulkPresent() {
    startTransition(async () => {
      const result = await bulkMarkPresent(programId);
      if (result.error) {
        toast.error(result.error);
      }
      router.refresh();
    });
  }

  function handleBulkAbsent() {
    startTransition(async () => {
      const result = await bulkMarkAbsent(programId);
      if (result.error) {
        toast.error(result.error);
      }
      setBulkAbsentOpen(false);
      router.refresh();
    });
  }

  // Holiday banner
  if (isHoliday) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <CalendarX className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="mb-2 text-lg font-semibold">Today is a Holiday</h3>
          <p className="text-muted-foreground">
            {holidayReason} — no attendance needed.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Empty state
  if (members.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Users className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="mb-2 text-lg font-semibold">No Members Enrolled</h3>
          <p className="text-muted-foreground">
            Enroll members in this program to start tracking attendance.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Locked banner */}
      {isAfterCutoff && (
        <Card>
          <CardContent className="flex items-center gap-3 py-4">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="font-medium">Attendance Locked</p>
              <p className="text-sm text-muted-foreground">
                Cutoff time ({cutoffTime}) has passed. Today&apos;s attendance is
                read-only.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary + Bulk actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Badge variant="secondary">
            {presentCount} present
          </Badge>
          <Badge variant="destructive">
            {absentCount} absent
          </Badge>
          {unmarkedCount > 0 && (
            <Badge variant="outline">
              {unmarkedCount} unmarked
            </Badge>
          )}
        </div>
        {!isReadOnly && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkPresent}
              disabled={isPending}
            >
              <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
              Mark All Present
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkAbsentOpen(true)}
              disabled={isPending}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Mark All Absent
            </Button>
          </div>
        )}
      </div>

      {/* Attendance table */}
      <Card>
        <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden sm:table-cell">Email</TableHead>
              {paymentActive && <TableHead className="hidden sm:table-cell">Balance</TableHead>}
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.programMemberId}>
                <TableCell className="font-medium">
                  {member.memberName}
                </TableCell>
                <TableCell className="hidden sm:table-cell text-muted-foreground">
                  {member.memberEmail}
                </TableCell>
                {paymentActive && (
                  <TableCell className="hidden sm:table-cell">
                    <span
                      className={
                        member.currentBalance < 0
                          ? 'text-destructive font-medium'
                          : ''
                      }
                    >
                      {toRupees(member.currentBalance)}
                    </span>
                  </TableCell>
                )}
                <TableCell className="text-right">
                  {isReadOnly ? (
                    <StatusBadge status={member.status} />
                  ) : (
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant={
                          member.status === 'PRESENT' ? 'default' : 'outline'
                        }
                        className={
                          member.status === 'PRESENT'
                            ? 'bg-success text-success-foreground hover:bg-success/90'
                            : ''
                        }
                        onClick={() =>
                          handleMark(member.programMemberId, 'PRESENT')
                        }
                        disabled={isPending}
                      >
                        Present
                      </Button>
                      <Button
                        size="sm"
                        variant={
                          member.status === 'ABSENT' ? 'default' : 'outline'
                        }
                        className={
                          member.status === 'ABSENT'
                            ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                            : ''
                        }
                        onClick={() =>
                          handleMark(member.programMemberId, 'ABSENT')
                        }
                        disabled={isPending}
                      >
                        Absent
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </Card>

      {/* Penalty info */}
      {paymentActive && !isReadOnly && (
        <p className="text-xs text-muted-foreground">
          Absence penalty: {toRupees(penaltyAmount)} per day
        </p>
      )}

      <ConfirmDialog
        open={bulkAbsentOpen}
        onOpenChange={setBulkAbsentOpen}
        title="Mark All Absent"
        description="This will mark all unmarked members as absent and apply penalty deductions. Are you sure?"
        confirmLabel="Mark All Absent"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleBulkAbsent}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: 'PRESENT' | 'ABSENT' | null }) {
  if (status === 'PRESENT') {
    return (
      <Badge className="bg-success text-success-foreground hover:bg-success/90">
        Present
      </Badge>
    );
  }
  if (status === 'ABSENT') {
    return (
      <Badge variant="destructive">
        Absent
      </Badge>
    );
  }
  return (
    <Badge variant="outline">
      Unmarked
    </Badge>
  );
}
