'use client';

import { useState, useTransition, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createProgram, createStandaloneProgram } from '@/actions/program';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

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

export function CreateProgramForm({ teamId }: Readonly<{ teamId?: string }>) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [penaltyAmount, setPenaltyAmount] = useState('100');
  const [courseDuration, setCourseDuration] = useState('1');
  const [courseDurationUnit, setCourseDurationUnit] = useState('MONTHS');
  const [depositAmount, setDepositAmount] = useState('');
  const [saturdayHoliday, setSaturdayHoliday] = useState(false);
  const [sundayHoliday, setSundayHoliday] = useState(false);

  const minDeposit = useCallback(() => {
    const penalty = parseFloat(penaltyAmount) || 0;
    const duration = parseInt(courseDuration, 10) || 0;
    return calculateMinDeposit(penalty, duration, courseDurationUnit);
  }, [penaltyAmount, courseDuration, courseDurationUnit]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);
    // Add switch values (not included in native form submission)
    formData.set('saturdayHoliday', String(saturdayHoliday));
    formData.set('sundayHoliday', String(sundayHoliday));

    startTransition(async () => {
      if (teamId) {
        const result = await createProgram(formData);
        if (result.error) {
          setError(result.error);
        } else {
          router.push(`/team/${teamId}`);
        }
      } else {
        const result = await createStandaloneProgram(formData);
        if (result.error) {
          setError(result.error);
        } else {
          router.push('/programs');
        }
      }
    });
  }

  const calculatedMin = minDeposit();
  const depositValue = depositAmount === '' ? '' : depositAmount;

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Create a program</CardTitle>
        <CardDescription>
          Set up a program with penalty and attendance rules
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {teamId && <input type="hidden" name="teamId" value={teamId} />}
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="name">Program Name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="e.g. JavaScript Batch 1"
              required
              minLength={2}
              maxLength={100}
              disabled={isPending}
              autoFocus
            />
          </div>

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
                defaultValue="21:00"
                disabled={isPending}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="courseDuration">Course Duration</Label>
              <Input
                id="courseDuration"
                name="courseDuration"
                type="number"
                min="1"
                value={courseDuration}
                onChange={(e) => setCourseDuration(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="courseDurationUnit">Duration Unit</Label>
              <Select
                name="courseDurationUnit"
                value={courseDurationUnit}
                onValueChange={setCourseDurationUnit}
                disabled={isPending}
              >
                <SelectTrigger id="courseDurationUnit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DAYS">Days</SelectItem>
                  <SelectItem value="WEEKS">Weeks</SelectItem>
                  <SelectItem value="MONTHS">Months</SelectItem>
                </SelectContent>
              </Select>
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
              placeholder={`Min: ₹${calculatedMin.toLocaleString('en-IN')} (or ₹0 to disable)`}
              value={depositValue}
              onChange={(e) => setDepositAmount(e.target.value)}
              disabled={isPending}
            />
            <p className="text-xs text-muted-foreground">
              Auto-calculated minimum: ₹{calculatedMin.toLocaleString('en-IN')}
              (capped at 1 month). Set to ₹0 to disable the payment system.
              Leave empty to use the minimum.
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Creating program...' : 'Create Program'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
