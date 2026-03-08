'use client';

import { useRouter } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type Enrollment = {
  programId: string;
  programName: string;
  teamName: string;
};

export function ProgramSelector({
  enrollments,
  selectedProgramId,
}: {
  enrollments: Enrollment[];
  selectedProgramId: string;
}) {
  const router = useRouter();

  // Group by team name
  const grouped = new Map<string, Enrollment[]>();
  for (const e of enrollments) {
    const list = grouped.get(e.teamName) || [];
    list.push(e);
    grouped.set(e.teamName, list);
  }

  return (
    <Select
      value={selectedProgramId}
      onValueChange={(value) => router.push(`/member?program=${value}`)}
    >
      <SelectTrigger className="w-full sm:w-[280px]">
        <SelectValue placeholder="Select program" />
      </SelectTrigger>
      <SelectContent>
        {Array.from(grouped.entries()).map(([teamName, programs]) => (
          <SelectGroup key={teamName}>
            <SelectLabel>{teamName}</SelectLabel>
            {programs.map((p) => (
              <SelectItem key={p.programId} value={p.programId}>
                {p.programName}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
