# RSVP Hub: Event RSVP App

A small full-stack Event RSVP app, generated with [bolt.new](https://bolt.new) and then
reviewed and fixed by hand (see [`writeup.md`](writeup.md)).

- **Frontend:** React 18 + TypeScript, Vite 7, Tailwind CSS
- **Backend:** Node + Express 5 (`server/index.mjs`)
- **Storage:** [PGlite](https://github.com/electric-sql/pglite), a Postgres that runs inside the Node process and
  saves to a local `pgdata/` folder. No database server, accounts or hosted services are needed.

## Features
- Create, view, edit and delete events (title, description, date/time, location, capacity).
- Visitors RSVP **Yes** or **No** with their name and email. Submitting again with the same email updates the earlier RSVP.
- Capacity is enforced on the server. Once the yes RSVPs reach capacity, new yes RSVPs get **"Event full"** (HTTP 409).
- Every event card and detail page shows a live count of yes RSVPs against capacity.
- Validation with friendly inline errors: required fields, email format, whole-number capacity, start time in the future for new events.

## Prerequisites
- **Node.js 20.19+ or 22.12+** (Vite 7's minimum). Tested with Node 24.9 and npm 11.6.
- npm (ships with Node).

## Install
```bash
npm install
```

## Run (development)
```bash
npm run dev
```
This starts both processes with `concurrently`:
- the app at **http://localhost:5173**
- the API at **http://localhost:3001** (Vite proxies `/api/*` to it)

The first start creates `./pgdata/`. Delete that folder to reset all data. It is gitignored.

Other scripts:
```bash
npm run dev:server   # API only
npm run dev:client   # frontend only
npm run build        # production build of the frontend into dist/
npm run lint         # eslint
npm run typecheck    # tsc --noEmit
```

## Environment
There is no `.env` file to set up.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3001` | Port the API listens on. If you change it, also change the `/api` proxy target in `vite.config.ts`. |

The database location is fixed at `./pgdata`, relative to where you start the server, so run the npm scripts from this folder.

## API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/events` | All events with `yes_count` / `rsvp_count`, soonest first |
| POST | `/api/events` | `{title, description, startsAt (ISO 8601), location, capacity}`. 400 with `fields` on validation errors |
| GET / PUT / DELETE | `/api/events/:id` | Non-numeric or unknown id gives 404. PUT can't lower capacity below the current yes count |
| GET | `/api/events/:id/rsvps` | Public list: name, status and time only (emails are not exposed) |
| POST | `/api/events/:id/rsvps` | `{attendeeName, email, status: "yes"\|"no"}`. 409 `Event full` when at capacity |

Errors are always JSON `{ "error": "...", "fields"?: {...} }`. Stack traces are logged on the server, never sent to the client.

## Known limitations
- **No accounts.** Anyone can edit or delete any event, and anyone who knows an attendee's email can change that attendee's RSVP. That's fine for a local demo; a real deployment would need organizer auth and email verification.
- **Single process.** PGlite is embedded, so run one API process at a time against a given `pgdata/`.

## Project layout
```
server/index.mjs          Express API, schema and validation
src/lib/api.ts            typed fetch client + date helpers
src/components/           EventsList, EventDetail (+ RSVP form), EventForm, Create/EditEvent
src/App.tsx               view switching (list / detail / create / edit)
evidence/                 diff of my fixes against the original Bolt export
```
