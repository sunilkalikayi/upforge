'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import { ArrowUpDown } from 'lucide-react';

type Team = Readonly<{
  id: string;
  name: string;
  adminName: string;
  programCount: number;
  memberCount: number;
  hasPaymentActive: boolean;
}>;

type SortKey = 'name' | 'adminName' | 'programCount' | 'memberCount';
type SortOrder = 'asc' | 'desc';

export function TeamsTable({ teams }: Readonly<{ teams: Team[] }>) {
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  }

  const sorted = [...teams].sort((a, b) => {
    const aVal = a[sortKey];
    const bVal = b[sortKey];
    const cmp =
      typeof aVal === 'string'
        ? aVal.localeCompare(bVal as string)
        : (aVal as number) - (bVal as number);
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  if (teams.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <p className="text-muted-foreground">No teams on the platform yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => handleSort('name')}
              >
                Team Name
                <ArrowUpDown className="h-3 w-3" />
              </button>
            </TableHead>
            <TableHead className="hidden sm:table-cell">
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => handleSort('adminName')}
              >
                Admin
                <ArrowUpDown className="h-3 w-3" />
              </button>
            </TableHead>
            <TableHead>
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => handleSort('programCount')}
              >
                Programs
                <ArrowUpDown className="h-3 w-3" />
              </button>
            </TableHead>
            <TableHead>
              <button
                type="button"
                className="flex items-center gap-1"
                onClick={() => handleSort('memberCount')}
              >
                Members
                <ArrowUpDown className="h-3 w-3" />
              </button>
            </TableHead>
            <TableHead>Payment</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((team) => (
            <TableRow key={team.id}>
              <TableCell className="font-medium">
                <Link
                  href={`/admin/teams/${team.id}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {team.name}
                </Link>
              </TableCell>
              <TableCell className="hidden sm:table-cell text-muted-foreground">
                {team.adminName}
              </TableCell>
              <TableCell>{team.programCount}</TableCell>
              <TableCell>{team.memberCount}</TableCell>
              <TableCell>
                {team.hasPaymentActive ? (
                  <Badge variant="secondary">Active</Badge>
                ) : (
                  <Badge variant="outline">None</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </Card>
  );
}
