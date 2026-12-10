import { FormEvent, useEffect, useState } from 'react';
import { ApiError, EventItem, FieldErrors, Rsvp, api, formatDateTime } from '@/lib/api';
import { ArrowLeft, CalendarDays, MapPin, Users, Pencil, Trash2, Loader2, PartyPopper, CircleX } from 'lucide-react';

interface Props {
  eventId: number;
  onBack: () => void;
  onEdit: (event: EventItem) => void;
  onDeleted: () => void;
}

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';

export function EventDetail({ eventId, onBack, onEdit, onDeleted }: Props) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'yes' | 'no' | ''>('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function loadRsvps() {
    api.listRsvps(eventId).then(setRsvps).catch(() => {});
  }

  useEffect(() => {
    setLoadError('');
    Promise.all([api.getEvent(eventId), api.listRsvps(eventId)])
      .then(([ev, rs]) => {
        setEvent(ev);
        setRsvps(rs);
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Something went wrong.'));
  }, [eventId]);

  if (loadError) {
    return (
      <div>
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-900">
          <ArrowLeft className="h-4 w-4" /> All events
        </button>
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</div>
      </div>
    );
  }

  if (event === null) {
    return <div className="flex items-center justify-center py-24 text-neutral-500"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  const full = event.yes_count >= event.capacity;
  const pct = Math.min(100, Math.round((event.yes_count / event.capacity) * 100));

  async function handleRsvp(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormMessage('');
    setMessageIsError(false);

    const nextErrors: FieldErrors = {};
    if (!name.trim()) nextErrors.attendeeName = 'Name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (status !== 'yes' && status !== 'no') nextErrors.status = 'Choose Yes or No.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.submitRsvp(eventId, {
        attendeeName: name.trim(),
        email: email.trim(),
        status: status as string,
      });
      setFormMessage(
        status === 'yes'
          ? `Thanks ${name.trim()}! Your RSVP is confirmed (${result.yes_count}/${event!.capacity} going).`
          : `Thanks ${name.trim()}! We've recorded your response.`
      );
      const refreshed = await api.getEvent(eventId);
      setEvent(refreshed);
      loadRsvps();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormMessage(err.message);
        setMessageIsError(true);
        setErrors(err.fields);
        try {
          const refreshed = await api.getEvent(eventId);
          setEvent(refreshed);
          loadRsvps();
        } catch { /* keep current view */ }
      } else {
        setFormMessage('Something went wrong. Please try again.');
        setMessageIsError(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    try {
      await api.deleteEvent(eventId);
      onDeleted();
    } catch (err) {
      setFormMessage(err instanceof ApiError ? err.message : 'Could not delete the event.');
      setMessageIsError(true);
      setConfirmDelete(false);
    }
  }

  const fieldError = (field: string) =>
    errors[field] ? <p className="mt-1 text-xs text-red-600">{errors[field]}</p> : null;

  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> All events
      </button>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <div className="border-b border-neutral-100 bg-gradient-to-r from-teal-700 to-teal-600 px-6 py-6 text-white sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{event.title}</h1>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${full ? 'bg-red-100 text-red-700' : 'bg-white/90 text-teal-800'}`}>
              {full ? 'Event full' : 'Open'}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-teal-50">
            <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" />{formatDateTime(event.starts_at)}</span>
            <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" />{event.location}</span>
          </div>
        </div>

        <div className="px-6 py-6 sm:px-8">
          <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-600">{event.description}</p>

          <div className="mt-6 rounded-lg bg-neutral-50 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-neutral-800">
                <Users className="h-4 w-4 text-teal-700" /> {event.yes_count} of {event.capacity} going
              </span>
              {full && <span className="font-semibold text-red-600">Event full</span>}
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
              <div className={`h-full rounded-full transition-all duration-500 ${full ? 'bg-red-500' : 'bg-teal-600'}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-neutral-500">{event.rsvp_count} total response{event.rsvp_count === 1 ? '' : 's'}</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button onClick={() => onEdit(event)}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50">
              <Pencil className="h-4 w-4" /> Edit
            </button>
            {confirmDelete ? (
              <span className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-700">
                Delete this event and its RSVPs?
                <button onClick={handleDelete} className="font-semibold text-red-700 hover:underline">Yes, delete</button>
                <button onClick={() => setConfirmDelete(false)} className="font-medium text-neutral-600 hover:underline">Cancel</button>
              </span>
            ) : (
              <button onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-neutral-900">RSVP to this event</h2>
          {full && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              This event is full. You can still RSVP "No" or join the list in case a spot opens up.
            </div>
          )}
          <form onSubmit={handleRsvp} className="mt-4 space-y-4" noValidate>
            {formMessage && (
              <div className={`rounded-lg px-4 py-3 text-sm ${messageIsError ? 'border border-red-200 bg-red-50 text-red-700' : 'border border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
                <span className="inline-flex items-center gap-2">
                  {messageIsError ? <CircleX className="h-4 w-4" /> : <PartyPopper className="h-4 w-4" />}
                  {formMessage}
                </span>
              </div>
            )}
            <div>
              <label htmlFor="rsvp-name" className="mb-1 block text-sm font-medium text-neutral-700">Your name</label>
              <input id="rsvp-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" />
              {fieldError('attendeeName')}
            </div>
            <div>
              <label htmlFor="rsvp-email" className="mb-1 block text-sm font-medium text-neutral-700">Email</label>
              <input id="rsvp-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" />
              {fieldError('email')}
            </div>
            <div>
              <span className="mb-1 block text-sm font-medium text-neutral-700">Will you attend?</span>
              <div className="grid grid-cols-2 gap-2">
                {(['yes', 'no'] as const).map((opt) => (
                  <button key={opt} type="button" onClick={() => setStatus(opt)}
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold capitalize transition ${
                      status === opt
                        ? opt === 'yes'
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-neutral-700 bg-neutral-700 text-white'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}>
                    {opt}
                  </button>
                ))}
              </div>
              {fieldError('status')}
            </div>
            <button type="submit" disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Submit RSVP
            </button>
            <p className="text-xs text-neutral-500">One response per email — submitting again updates your earlier RSVP.</p>
          </form>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-neutral-900">Responses</h2>
          {rsvps.length === 0 ? (
            <p className="mt-3 text-sm text-neutral-500">No RSVPs yet. Be the first to respond.</p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-100">
              {rsvps.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-900">{r.attendee_name}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    r.status === 'yes' ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'
                  }`}>
                    {r.status === 'yes' ? 'Going' : 'Not going'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
