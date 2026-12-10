export interface EventItem {
  id: number;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  yes_count: number;
  rsvp_count: number;
}

export interface Rsvp {
  id: number;
  attendee_name: string;
  status: 'yes' | 'no';
  created_at: string;
}

export interface FieldErrors {
  [field: string]: string;
}

export class ApiError extends Error {
  fields: FieldErrors;
  constructor(message: string, fields: FieldErrors = {}) {
    super(message);
    this.fields = fields;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new ApiError('Could not reach the server. Is it running?');
  }

  if (res.status === 204) return undefined as T;

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response falls through to the generic error below
  }

  if (!res.ok) {
    const err = body as { error?: string; fields?: FieldErrors } | null;
    throw new ApiError(err?.error || 'Something went wrong. Please try again.', err?.fields ?? {});
  }
  return body as T;
}

export const api = {
  listEvents: () => request<EventItem[]>('/api/events'),
  getEvent: (id: number) => request<EventItem>(`/api/events/${id}`),
  createEvent: (payload: EventFormValues) =>
    request<EventItem>('/api/events', { method: 'POST', body: JSON.stringify(payload) }),
  updateEvent: (id: number, payload: EventFormValues) =>
    request<EventItem>(`/api/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEvent: (id: number) => request<void>(`/api/events/${id}`, { method: 'DELETE' }),
  listRsvps: (eventId: number) => request<Rsvp[]>(`/api/events/${eventId}/rsvps`),
  submitRsvp: (eventId: number, payload: { attendeeName: string; email: string; status: string }) =>
    request<{ ok: boolean; yes_count: number; rsvp_count: number }>(
      `/api/events/${eventId}/rsvps`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
};

export interface EventFormValues {
  title: string;
  description: string;
  startsAt: string;
  location: string;
  capacity: number;
}

/** `<input type="datetime-local">` value (local wall-clock time, no zone) -> ISO-8601 UTC instant. */
export function localInputToIso(local: string): string {
  return new Date(local).toISOString();
}

/** ISO instant from the API -> `datetime-local` value in the viewer's own timezone. */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
