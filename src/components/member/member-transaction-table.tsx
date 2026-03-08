'use client';

import { toRupees } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type Transaction = {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  date: string;
};

export function MemberTransactionTable({
  transactions,
}: {
  transactions: Transaction[];
}) {
  if (transactions.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        No transactions yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Balance</TableHead>
          <TableHead className="hidden sm:table-cell">Description</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((txn) => (
          <TableRow key={txn.id}>
            <TableCell className="whitespace-nowrap">
              {new Date(txn.date + 'T00:00:00').toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </TableCell>
            <TableCell>
              <Badge
                variant={txn.type === 'CREDIT' ? 'secondary' : 'destructive'}
                className={
                  txn.type === 'CREDIT'
                    ? 'bg-success/10 text-success'
                    : ''
                }
              >
                {txn.type === 'CREDIT' ? 'Credit' : 'Debit'}
              </Badge>
            </TableCell>
            <TableCell
              className={`text-right font-medium ${
                txn.type === 'CREDIT'
                  ? 'text-success'
                  : 'text-destructive'
              }`}
            >
              {txn.type === 'CREDIT' ? '+' : '-'}
              {toRupees(txn.amount)}
            </TableCell>
            <TableCell className="text-right">
              {toRupees(txn.balanceAfter)}
            </TableCell>
            <TableCell className="hidden sm:table-cell text-muted-foreground">
              {txn.description || '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}
