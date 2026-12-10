import { FormEvent, useState } from 'react';
import { ApiError, EventFormValues, FieldErrors, localInputToIso } from '@/lib/api';
import { Loader2, X } from 'lucide-react';

interface Props {
  initial?: Partial<EventFormValues>;
  submitLabel: string;
  onSubmit: (values: EventFormValues) => Promise<void>;
  onCancel?: () => void;
}

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';

export function EventForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [startsAt, setStartsAt] = useState(initial?.startsAt ?? '');
  const [capacity, setCapacity] = useState(initial?.capacity?.toString() ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError('');

    const capacityNum = Number(capacity);
    if (!title.trim() || !description.trim() || !location.trim() || !startsAt) {
      setFormError('Please fill in all fields.');
      if (!title.trim()) setErrors((p) => ({ ...p, title: 'Title is required.' }));
      if (!description.trim()) setErrors((p) => ({ ...p, description: 'Description is required.' }));
      if (!location.trim()) setErrors((p) => ({ ...p, location: 'Location is required.' }));
      if (!startsAt) setErrors((p) => ({ ...p, startsAt: 'Date and time are required.' }));
      return;
    }
    if (!Number.isInteger(capacityNum) || capacityNum <= 0) {
      setErrors((p) => ({ ...p, capacity: 'Capacity must be a whole number of at least 1.' }));
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        startsAt: localInputToIso(startsAt),
        location: location.trim(),
        capacity: capacityNum,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setErrors(err.fields);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (field: string) =>
    errors[field] ? <p className="mt-1 text-xs text-red-600">{errors[field]}</p> : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </div>
      )}

      <div>
        <label htmlFor="title" className="mb-1 block text-sm font-medium text-neutral-700">Title</label>
        <input id="title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Spring Product Launch" />
        {fieldError('title')}
      </div>

      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium text-neutral-700">Description</label>
        <textarea id="description" className={inputClass} rows={3} value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="What is this event about?" />
        {fieldError('description')}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="startsAt" className="mb-1 block text-sm font-medium text-neutral-700">Date &amp; time</label>
          <input id="startsAt" type="datetime-local" className={inputClass} value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)} />
          {fieldError('startsAt')}
        </div>
        <div>
          <label htmlFor="capacity" className="mb-1 block text-sm font-medium text-neutral-700">Capacity</label>
          <input id="capacity" type="number" min={1} className={inputClass} value={capacity}
            onChange={(e) => setCapacity(e.target.value)} placeholder="e.g. 50" />
          {fieldError('capacity')}
        </div>
      </div>

      <div>
        <label htmlFor="location" className="mb-1 block text-sm font-medium text-neutral-700">Location</label>
        <input id="location" className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Community Hall, Main St" />
        {fieldError('location')}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button type="submit" disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100">
            <X className="h-4 w-4" /> Cancel
          </button>
        )}
      </div>
    </form>
  );
}
