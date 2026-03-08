'use client';

import { useState, useTransition, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { updateProgramSettings } from '@/actions/program';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

type ProgramSettings = {
  id: string;
  name: string;
  penaltyAmount: number; // paise
  courseDuration: number;
  courseDurationUnit: string;
  depositAmount: number; // paise
  cutoffTime: string;
  saturdayHoliday: boolean;
  sundayHoliday: boolean;
};

function calculateMinDeposit(
  penaltyRupees: number,
  duration: number,
  unit: string,
): number {
  let totalDays: number;
  switch (unit) {
    case 'DAYS':
      totalDays = duration;
      break;
    case 'WEEKS':
      totalDays = duration * 7;
      break;
    case 'MONTHS':
      totalDays = duration * 31;
      break;
    default:
      return 0;
  }
  const effectiveDays = totalDays < 31 ? totalDays : 31;
  return penaltyRupees * effectiveDays;
}

export function ProgramSettingsForm({ program }: { program: ProgramSettings }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [penaltyAmount, setPenaltyAmount] = useState(
    String(program.penaltyAmount / 100),
  );
  const [depositAmount, setDepositAmount] = useState(
    String(program.depositAmount / 100),
  );
  const [saturdayHoliday, setSaturdayHoliday] = useState(
    program.saturdayHoliday,
  );
  const [sundayHoliday, setSundayHoliday] = useState(program.sundayHoliday);

  const minDeposit = useCallback(() => {
    const penalty = parseFloat(penaltyAmount) || 0;
    return calculateMinDeposit(
      penalty,
      program.courseDuration,
      program.courseDurationUnit,
    );
  }, [penaltyAmount, program.courseDuration, program.courseDurationUnit]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    formData.set('saturdayHoliday', String(saturdayHoliday));
    formData.set('sundayHoliday', String(sundayHoliday));

    startTransition(async () => {
      const result = await updateProgramSettings(program.id, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setSuccess(true);
        router.refresh();
      }
    });
  }

  const calculatedMin = minDeposit();
  const durationLabel = `${program.courseDuration} ${program.courseDurationUnit.toLowerCase()}`;

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle className="text-xl">{program.name} — Settings</CardTitle>
        <CardDescription>
          Duration: {durationLabel} (cannot be changed). Changes apply from
          today forward.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-md bg-success/10 p-3 text-sm text-success">
              Settings updated successfully.
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="penaltyAmount">Penalty Amount (₹)</Label>
              <Input
                id="penaltyAmount"
                name="penaltyAmount"
                type="number"
                min="0"
                step="1"
                value={penaltyAmount}
                onChange={(e) => setPenaltyAmount(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="cutoffTime">Cutoff Time</Label>
              <Input
                id="cutoffTime"
                name="cutoffTime"
                type="time"
                defaultValue={program.cutoffTime}
                disabled={isPending}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border p-3">
            <Label htmlFor="saturdayHoliday" className="font-normal">
              Saturday is a holiday
            </Label>
            <Switch
              id="saturdayHoliday"
              checked={saturdayHoliday}
              onCheckedChange={setSaturdayHoliday}
              disabled={isPending}
            />
          </div>

          <div className="flex items-center justify-between rounded-md border p-3">
            <Label htmlFor="sundayHoliday" className="font-normal">
              Sunday is a holiday
            </Label>
            <Switch
              id="sundayHoliday"
              checked={sundayHoliday}
              onCheckedChange={setSundayHoliday}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="depositAmount">Deposit Amount (₹)</Label>
            <Input
              id="depositAmount"
              name="depositAmount"
              type="number"
              min="0"
              step="1"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              disabled={isPending}
            />
            <p className="text-xs text-muted-foreground">
              Recalculated minimum: ₹{calculatedMin.toLocaleString('en-IN')}
              (capped at 1 month). Set to ₹0 to disable payments.
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Settings'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
