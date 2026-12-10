import { ApiError, EventFormValues, api } from '@/lib/api';
import { EventForm } from '@/components/EventForm';
import { ArrowLeft } from 'lucide-react';

interface Props {
  onBack: () => void;
  onCreated: () => void;
}

export function CreateEvent({ onBack, onCreated }: Props) {
  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> All events
      </button>
      <div className="mx-auto max-w-xl rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">Create event</h1>
        <p className="mb-6 mt-1 text-sm text-neutral-500">Fill in the details below. Attendees can RSVP once the event is saved.</p>
        <EventForm submitLabel="Create event" onSubmit={async (values) => {
          await api.createEvent(values);
          onCreated();
        }} onCancel={onBack} />
      </div>
    </div>
  );
}

interface EditProps {
  eventId: number;
  initial: Partial<EventFormValues>;
  onBack: () => void;
  onSaved: () => void;
}

export function EditEvent({ eventId, initial, onBack, onSaved }: EditProps) {
  return (
    <div>
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-900">
        <ArrowLeft className="h-4 w-4" /> Back to event
      </button>
      <div className="mx-auto max-w-xl rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">Edit event</h1>
        <p className="mb-6 mt-1 text-sm text-neutral-500">Capacity can't go below the yes RSVPs already received.</p>
        <EventForm initial={initial} submitLabel="Save changes" onSubmit={async (values) => {
          try {
            await api.updateEvent(eventId, values);
            onSaved();
          } catch (err) {
            throw err instanceof ApiError ? err : new ApiError('Something went wrong. Please try again.');
          }
        }} onCancel={onBack} />
      </div>
    </div>
  );
}
