import { toRupees } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type SummaryRow = {
  teamName: string;
  programName: string;
  present: number;
  absent: number;
  percentage: number;
  depositAmount: number;
  currentBalance: number;
};

export function MemberSummaryTable({ rows }: { rows: SummaryRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Team</TableHead>
          <TableHead>Program</TableHead>
          <TableHead className="text-center">Present</TableHead>
          <TableHead className="text-center">Absent</TableHead>
          <TableHead className="text-center">Attendance</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={`${row.teamName}-${row.programName}`}>
            <TableCell>{row.teamName}</TableCell>
            <TableCell className="font-medium">{row.programName}</TableCell>
            <TableCell className="text-center">{row.present}</TableCell>
            <TableCell className="text-center">{row.absent}</TableCell>
            <TableCell className="text-center">{row.percentage}%</TableCell>
            <TableCell className="text-right">
              {row.depositAmount > 0 ? (
                <span
                  className={
                    row.currentBalance < 0
                      ? 'text-red-600 dark:text-red-400'
                      : ''
                  }
                >
                  {toRupees(row.currentBalance)}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
