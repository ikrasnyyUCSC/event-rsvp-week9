import { useState } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import { EventItem, isoToLocalInput } from '@/lib/api';
import { EventsList } from '@/components/EventsList';
import { EventDetail } from '@/components/EventDetail';
import { CreateEvent, EditEvent } from '@/components/CreateEvent';

type View =
  | { name: 'list' }
  | { name: 'create' }
  | { name: 'detail'; eventId: number }
  | { name: 'edit'; event: EventItem };

function App() {
  const [view, setView] = useState<View>({ name: 'list' });

  return (
    <div className="min-h-screen bg-neutral-100">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <button onClick={() => setView({ name: 'list' })} className="inline-flex items-center gap-2 text-left">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
              <CalendarDays className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight text-neutral-900">RSVP Hub</span>
              <span className="block text-xs text-neutral-500">Events &amp; guest responses</span>
            </span>
          </button>
          <span className="hidden items-center gap-1.5 text-xs text-neutral-500 sm:inline-flex">
            <MapPin className="h-3.5 w-3.5" /> Local-first, your data stays on this machine
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {view.name === 'list' && (
          <EventsList
            onOpenEvent={(id) => setView({ name: 'detail', eventId: id })}
            onCreateEvent={() => setView({ name: 'create' })}
          />
        )}
        {view.name === 'create' && (
          <CreateEvent
            onBack={() => setView({ name: 'list' })}
            onCreated={() => setView({ name: 'list' })}
          />
        )}
        {view.name === 'detail' && (
          <EventDetail
            key={view.eventId}
            eventId={view.eventId}
            onBack={() => setView({ name: 'list' })}
            onEdit={(event) => setView({ name: 'edit', event })}
            onDeleted={() => setView({ name: 'list' })}
          />
        )}
        {view.name === 'edit' && (
          <EditEvent
            eventId={view.event.id}
            initial={{
              title: view.event.title,
              description: view.event.description,
              location: view.event.location,
              startsAt: isoToLocalInput(view.event.starts_at),
              capacity: view.event.capacity,
            }}
            onBack={() => setView({ name: 'detail', eventId: view.event.id })}
            onSaved={() => setView({ name: 'detail', eventId: view.event.id })}
          />
        )}
      </main>
    </div>
  );
}

export default App;
