'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addScheduleEntry } from '@/actions/schedule';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CalendarIcon, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AddScheduleDialog({ programId }: { programId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function addItem() {
    setItems([...items, '']);
  }

  function updateItem(index: number, value: string) {
    const updated = [...items];
    updated[index] = value;
    setItems(updated);
  }

  function removeItem(index: number) {
    setItems(items.filter((_, i) => i !== index));
  }

  function resetForm() {
    setDate(undefined);
    setTitle('');
    setDescription('');
    setItems([]);
    setError(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError('Please select a date.');
      return;
    }

    if (title.trim().length < 2) {
      setError('Title must be at least 2 characters.');
      return;
    }

    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const validItems = items
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
      .map((t) => ({ title: t }));

    startTransition(async () => {
      const result = await addScheduleEntry(
        programId,
        dateStr,
        title,
        description || undefined,
        validItems.length > 0 ? validItems : undefined,
      );
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        resetForm();
        router.refresh();
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Schedule
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Schedule Entry</DialogTitle>
          <DialogDescription>
            Plan a session for a specific date.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label>Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !date && 'text-muted-foreground',
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date
                    ? date.toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'Pick a date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="schedule-title">Title</Label>
            <Input
              id="schedule-title"
              type="text"
              placeholder="e.g. Introduction to React Hooks"
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="schedule-desc">Description (optional)</Label>
            <Textarea
              id="schedule-desc"
              placeholder="Detailed notes about the session..."
              maxLength={1000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>Topics / Items</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                disabled={isPending}
                className="gap-1"
              >
                <Plus className="h-3 w-3" />
                Add Item
              </Button>
            </div>
            {items.length > 0 && (
              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <span className="flex h-9 w-6 shrink-0 items-center justify-center text-xs text-muted-foreground">
                      {index + 1}.
                    </span>
                    <Input
                      type="text"
                      placeholder="Item title"
                      minLength={2}
                      maxLength={200}
                      value={item}
                      onChange={(e) => updateItem(index, e.target.value)}
                      disabled={isPending}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove item"
                      onClick={() => removeItem(index)}
                      disabled={isPending}
                      className="h-9 w-9 shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={isPending || !date || title.trim().length < 2}
          >
            {isPending ? 'Saving...' : 'Save Schedule'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
