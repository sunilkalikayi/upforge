'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateScheduleEntry } from '@/actions/schedule';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Pencil, Plus, X } from 'lucide-react';

type ScheduleEntry = {
  id: string;
  date: string;
  title: string;
  description: string | null;
  items: { id: string; title: string; sortOrder: number }[];
};

export function EditScheduleDialog({ entry }: { entry: ScheduleEntry }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(entry.title);
  const [description, setDescription] = useState(entry.description || '');
  const [items, setItems] = useState<string[]>(
    entry.items
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((i) => i.title),
  );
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
    setTitle(entry.title);
    setDescription(entry.description || '');
    setItems(
      entry.items
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => i.title),
    );
    setError(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Title must be at least 2 characters.');
      return;
    }

    const validItems = items
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
      .map((t) => ({ title: t }));

    startTransition(async () => {
      const result = await updateScheduleEntry(
        entry.id,
        title,
        description || undefined,
        validItems.length > 0 ? validItems : undefined,
      );
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  const formattedDate = new Date(entry.date + 'T00:00:00').toLocaleDateString(
    'en-IN',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Edit schedule entry"
          className="h-8 w-8 text-muted-foreground"
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Schedule Entry</DialogTitle>
          <DialogDescription>
            Update the session for {formattedDate}.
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
            <p className="text-sm font-medium">{formattedDate}</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`edit-title-${entry.id}`}>Title</Label>
            <Input
              id={`edit-title-${entry.id}`}
              type="text"
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={`edit-desc-${entry.id}`}>
              Description (optional)
            </Label>
            <Textarea
              id={`edit-desc-${entry.id}`}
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
            disabled={isPending || title.trim().length < 2}
          >
            {isPending ? 'Saving...' : 'Update Schedule'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
