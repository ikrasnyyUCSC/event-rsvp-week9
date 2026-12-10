# Week 9 Writeup: The Software Factory (Generate & Critique)

**Generator:** bolt.new (default model, "Standard" mode). **Reviewer/fixer:** me, working with Claude Code.
**Result:** Bolt produced a working app on the **first prompt**. Review then found **6 problems**; the 3 main
ones are below. All were fixed by hand, and `npm run lint`, `npm run typecheck` and `npm run build` now pass.
The full before/after diff is [`evidence/bolt-vs-fixed.diff`](evidence/bolt-vs-fixed.diff).

## 1. Prompt and iterations

**Iterations: 1 prompt.** I used `starter/PROMPT.md` unchanged except for one sentence under *Tech*, so that the
app wouldn't depend on Bolt's hosted database (which needs an account):

> Persistent storage (a database or file store). **It must run locally with no external accounts or hosted
> services: use a local store such as SQLite or a JSON file behind a small server API.**

Bolt chose Vite + React + Tailwind, a small Express API, and PGlite (an embedded Postgres saved to `pgdata/`).
It ran a 5-step plan (deps → API → frontend → "verify end-to-end" → README) and reported that it had
verified create/edit/delete, capacity blocking, invalid-email rejection and repeat RSVPs.

**Scope check (against the assignment's minimum scope):**

| Requirement | Generated app |
|---|---|
| CRUD events (title, date, location, capacity) | ✅ plus description |
| RSVP yes/no with name + email | ✅ upserts by email |
| Enforce capacity, "Event full" | ✅ server returns 409, UI shows a badge; held under 10 concurrent requests (2 accepted, 8 rejected) |
| Live yes-count vs capacity | ✅ cards + detail page |
| Persistent storage | ✅ PGlite on disk |
| Validation + friendly errors | ✅ client- and server-side (with gaps, below) |
| Local-run instructions | ✅ short README (expanded by me) |

Bolt's own preview pane showed `Cannot GET /`, because it opened the API port instead of the Vite port. The
exported code itself ran fine with `npm install && npm run dev`.

## 2. Issues found and how I fixed them

All fixes were **by hand** (not by re-prompting Bolt), so I could test each one in isolation. Each issue was
first reproduced against the unmodified export.

### Issue 1: Every event time is wrong by the viewer's UTC offset (bug, high)
**Repro:** in the UI, create "Board game night" at **6:00 PM** (browser in `America/Los_Angeles`). The events list
shows **Fri, Feb 5, 2027, 10:00 AM**.

**Cause:** `<input type="datetime-local">` yields wall-clock time with no timezone (`2027-02-05T18:00`). The client
sent that string as-is, and the server stored it in a `TIMESTAMPTZ` column, where PGlite's session timezone is UTC.
So 6 PM local became 18:00 UTC, which then displays as 10 AM Pacific. The edit form had the mirror-image bug: it
pre-filled with `toISOString().slice(0,16)`, which is UTC time.

**Fix:** two helpers in `src/lib/api.ts`. `localInputToIso()` converts the input to a real UTC instant before
sending (used in `EventForm`), and `isoToLocalInput()` formats the stored instant back into local time for the
edit form (used in `App.tsx`).
**Verified:** the same 6 PM event now shows **6:00 PM**, and the edit form pre-fills `2027-02-05T18:00`.

### Issue 2: Bad ids crash with a 500 that leaks a stack trace (bug + security)
**Repro:** `curl localhost:3001/api/events/abc` returns **HTTP 500** with an HTML page containing the Postgres error
`invalid input syntax for type integer`, a stack trace, and absolute file paths from the server
(`/Users/<name>/…/node_modules/@electric-sql/pglite/…`). Malformed JSON and oversized bodies also got Express's
HTML error pages, which the frontend can't parse.

**Fix (`server/index.mjs`):**
- `app.param('id', …)` rejects any non-positive-integer id with a JSON **404** `Event not found.`
- A final error-handling middleware always returns JSON: 400 for invalid JSON, 413 for too large, and a generic 500 otherwise. Stack traces go to the server log only.

**Verified:** `/api/events/abc` → 404 JSON; `{bad` → 400 JSON; a 200 KB title → 413 JSON; no stack traces in any response.

### Issue 3: Every visitor can read every attendee's email (privacy)
**Repro:** `GET /api/events/:id/rsvps` returned `attendee_name`, **`email`** and status for every RSVP, and the
event page printed each email under the name. Anyone opening an event could harvest all attendees' addresses.

**Fix:** the public endpoint now selects only `id, attendee_name, status, created_at`. I also removed the email
line from `EventDetail.tsx` and the `email` field from the `Rsvp` type.
**Verified:** the response now has no `email` key; the UI shows the name and Going / Not going.

### Smaller fixes
4. **Events could be created in the past** (a 1999 event appeared under "Upcoming events"). New events must now start in the future, which returns a field error on `startsAt`. Editing an existing event is still allowed, so past events can be corrected.
5. **The generated code failed its own `npm run lint`** (2 errors): an unused `api` import in `App.tsx`, and dead `submitError` state in `EditEvent`. Both removed; lint is clean.
6. **Repo hygiene:**
   - `.gitignore` did not include `pgdata/`, and the Bolt export shipped a **38 MB** database of Bolt's own test data. Added `pgdata/` and excluded the folder from this repo.
   - Removed the unused `@supabase/supabase-js` dependency (13 packages).
   - Renamed the package from `vite-react-typescript-starter`.

**Checked and found OK:** 10 simultaneous "yes" RSVPs to a capacity-2 event gave exactly 2 × 201 and 8 × 409.
Lowering capacity below the current yes count is rejected, and SQL is fully parameterized.

**Known limitation (documented, not fixed):** there are no accounts, so anyone can edit or delete events, or change
another attendee's RSVP if they know that person's email. Fixing that needs auth and email verification, which is
beyond this app's scope.

## 3. What I learned

It built a decent looking app super fast, but it had bugs you wouldn't notice from just clicking around (timezones, leaked emails). If it was improving itself the first stuff to break would be things like that. I'd add a CI check it can't edit and have a person review schema/API changes.
