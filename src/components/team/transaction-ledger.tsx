'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteDebit } from '@/actions/deposits';
import { toRupees } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Pencil, Trash2 } from 'lucide-react';
import { EditDebitDialog } from '@/components/team/edit-debit-dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { toast } from 'sonner';

type TransactionRow = {
  id: string;
  programMemberId: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  date: string;
  createdAt: Date | null;
  memberName: string;
};

type MemberOption = {
  id: string;
  name: string;
};

type TransactionLedgerProps = {
  transactions: TransactionRow[];
  memberOptions: MemberOption[];
  programId: string;
  currentFilters: {
    member?: string;
    type?: string;
    from?: string;
    to?: string;
  };
  isSuperAdmin: boolean;
};

export function TransactionLedger({
  transactions,
  memberOptions,
  programId,
  currentFilters,
  isSuperAdmin,
}: TransactionLedgerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    amount: number;
    memberName: string;
  } | null>(null);

  function applyFilter(key: string, value: string) {
    const params = new URLSearchParams();
    const filters = { ...currentFilters, [key]: value };

    for (const [k, v] of Object.entries(filters)) {
      if (v && v !== 'all') params.set(k, v);
    }

    router.push(
      `/team/programs/${programId}/ledger${params.toString() ? '?' + params.toString() : ''}`,
    );
  }

  function handleDelete() {
    if (!deleteTarget) return;

    startTransition(async () => {
      const result = await deleteDebit(deleteTarget.id);
      if (result.error) {
        toast.error(result.error);
      }
      setDeleteTarget(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid gap-1.5">
            <Label className="text-xs">Member</Label>
            <Select
              value={currentFilters.member || 'all'}
              onValueChange={(v) => applyFilter('member', v)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All members" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All members</SelectItem>
                {memberOptions.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs">Type</Label>
            <Select
              value={currentFilters.type || 'all'}
              onValueChange={(v) => applyFilter('type', v)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="DEBIT">Debit</SelectItem>
                <SelectItem value="CREDIT">Credit</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs">From</Label>
            <Input
              type="date"
              className="w-[160px]"
              value={currentFilters.from || ''}
              onChange={(e) => applyFilter('from', e.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs">To</Label>
            <Input
              type="date"
              className="w-[160px]"
              value={currentFilters.to || ''}
              onChange={(e) => applyFilter('to', e.target.value)}
            />
          </div>
        </div>
      </Card>

      {/* Transactions table */}
      {transactions.length === 0 ? (
        <Card className="p-8">
          <p className="text-center text-sm text-muted-foreground">
            No transactions found.
          </p>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead className="hidden sm:table-cell">Balance After</TableHead>
                <TableHead className="hidden sm:table-cell">Description</TableHead>
                {isSuperAdmin && <TableHead className="hidden sm:table-cell w-20" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((txn) => (
                <TableRow key={txn.id}>
                  <TableCell className="whitespace-nowrap">
                    {txn.date}
                  </TableCell>
                  <TableCell className="font-medium">
                    {txn.memberName}
                  </TableCell>
                  <TableCell>
                    {txn.type === 'DEBIT' ? (
                      <Badge variant="destructive">Debit</Badge>
                    ) : (
                      <Badge
                        variant="secondary"
                        className="bg-success/10 text-success"
                      >
                        Credit
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell
                    className={
                      txn.type === 'DEBIT'
                        ? 'text-destructive font-medium'
                        : 'text-success font-medium'
                    }
                  >
                    {txn.type === 'DEBIT' ? '−' : '+'}
                    {toRupees(txn.amount)}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <span
                      className={
                        txn.balanceAfter < 0
                          ? 'text-destructive font-medium'
                          : ''
                      }
                    >
                      {toRupees(txn.balanceAfter)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell max-w-[200px] truncate text-muted-foreground">
                    {txn.description || '—'}
                  </TableCell>
                  {isSuperAdmin && (
                    <TableCell className="hidden sm:table-cell">
                      {txn.type === 'DEBIT' && (
                        <div className="flex gap-1">
                          <EditDebitDialog
                            transactionId={txn.id}
                            currentAmount={txn.amount}
                            memberName={txn.memberName}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete debit"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setDeleteTarget({ id: txn.id, amount: txn.amount, memberName: txn.memberName })
                            }
                            disabled={isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </Card>
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Debit"
        description={
          deleteTarget
            ? `Delete this debit and restore ${toRupees(deleteTarget.amount)} to ${deleteTarget.memberName}'s balance?`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
