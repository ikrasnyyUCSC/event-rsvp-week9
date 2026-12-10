import { useEffect, useState } from 'react';
import { ApiError, EventItem, api, formatDateTime } from '@/lib/api';
import { CalendarDays, MapPin, Users, Plus, Loader2 } from 'lucide-react';

interface Props {
  onOpenEvent: (id: number) => void;
  onCreateEvent: () => void;
}

export function EventsList({ onOpenEvent, onCreateEvent }: Props) {
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listEvents()
      .then(setEvents)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Something went wrong.'));
  }, []);

  if (error) {
    return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>;
  }

  if (events === null) {
    return (
      <div className="flex items-center justify-center py-24 text-neutral-500">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Upcoming events</h1>
          <p className="mt-1 text-sm text-neutral-500">{events.length} event{events.length === 1 ? '' : 's'} scheduled</p>
        </div>
        <button onClick={onCreateEvent}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800">
          <Plus className="h-4 w-4" /> Create event
        </button>
      </div>

      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-neutral-300" />
          <h2 className="mt-3 text-base font-semibold text-neutral-900">No events yet</h2>
          <p className="mt-1 text-sm text-neutral-500">Create your first event to start collecting RSVPs.</p>
          <button onClick={onCreateEvent}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800">
            <Plus className="h-4 w-4" /> Create event
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const full = ev.yes_count >= ev.capacity;
            const pct = Math.min(100, Math.round((ev.yes_count / ev.capacity) * 100));
            return (
              <li key={ev.id}>
                <button onClick={() => onOpenEvent(ev.id)}
                  className="h-full w-full rounded-xl border border-neutral-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:border-teal-600/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${full ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {full ? 'Event full' : 'Open'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                      <Users className="h-3.5 w-3.5" /> {ev.yes_count}/{ev.capacity} going
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-neutral-900">{ev.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{ev.description}</p>
                  <div className="mt-4 space-y-1 text-sm text-neutral-600">
                    <p className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-neutral-400" />{formatDateTime(ev.starts_at)}</p>
                    <p className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-neutral-400" />{ev.location}</p>
                  </div>
                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div className={`h-full rounded-full transition-all ${full ? 'bg-red-500' : 'bg-teal-600'}`} style={{ width: `${pct}%` }} />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
