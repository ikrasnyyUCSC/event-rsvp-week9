# Project memory

## Product intent & audience

- "RSVP Hub" — a small Event RSVP web app for local use: organizers create/manage events; visitors RSVP yes/no with name + email.
- Core entities: Event (title, description, date/time, location, capacity int) and RSVP (name, email, yes/no status, linked to event).
- Features: full event CRUD, RSVP form on event pages, capacity enforcement (block yes RSVPs when full, show "Event full"), live yes-count vs capacity, basic validation with friendly errors.
- Must run fully locally — no external accounts or hosted services.

## Brand personality & voice

- Clean, simple, friendly; approachable tone in error messages and UI copy.

## Visual design & UX direction

- Events list: cards with live "going" count, progress bar toward capacity, "Event full" badge; header button to create events.
- Event detail page: full details, RSVP form (name, email, Yes/No) with inline validation and friendly error messages; responses listed beside the form.
- UX details: seat freed when a "No" RSVP or updated response arrives; repeat RSVPs update by email.

## Decisions, constraints & rationale

- Stack: Vite + React (JSX, Tailwind, lucide-react), per `.bolt/prompt` conventions (`@/` alias).
- Storage: PGlite (local Postgres running in-process, persisted to a `pgdata` folder on disk) behind a small Node API on port 3001 — chosen to satisfy the fully-local requirement without hosted DBs.
- Capacity rules enforced server-side: block new yes RSVPs at capacity; capacity cannot be lowered below existing yes RSVPs.
- Dev workflow: `npm run dev` starts frontend on :5173 and API on :3001 automatically; deleting `pgdata` resets data. README documents setup.
- Verified end-to-end: CRUD, capacity blocking, email validation, repeat-RSVP updates, deletion.

## Open questions & assumptions

- No auth/admin distinction — anyone can edit/delete events (single-user assumption).
- Assumed one RSVP per email per event (updates by email).
- Date/time handled as plain input; no timezone or calendar-export features requested.