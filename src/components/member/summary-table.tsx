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
    <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="hidden sm:table-cell">Team</TableHead>
          <TableHead>Program</TableHead>
          <TableHead className="hidden sm:table-cell text-center">Present</TableHead>
          <TableHead className="hidden sm:table-cell text-center">Absent</TableHead>
          <TableHead className="text-center">Attendance</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={`${row.teamName}-${row.programName}`}>
            <TableCell className="hidden sm:table-cell">{row.teamName}</TableCell>
            <TableCell className="font-medium">{row.programName}</TableCell>
            <TableCell className="hidden sm:table-cell text-center">{row.present}</TableCell>
            <TableCell className="hidden sm:table-cell text-center">{row.absent}</TableCell>
            <TableCell className="text-center">{row.percentage}%</TableCell>
            <TableCell className="text-right">
              {row.depositAmount > 0 ? (
                <span
                  className={
                    row.currentBalance < 0
                      ? 'text-destructive'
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
    </div>
  );
}
