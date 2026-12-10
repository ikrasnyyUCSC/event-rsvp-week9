import express from 'express';
import { PGlite } from '@electric-sql/pglite';

const PORT = process.env.PORT || 3001;
const DATA_DIR = './pgdata';

const db = new PGlite(DATA_DIR);

await db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS rsvps (
    id SERIAL PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    attendee_name TEXT NOT NULL,
    email TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('yes', 'no')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, email)
  );
`);

const app = express();
app.use(express.json());

// Route ids must be positive integers; anything else is "not found", not a database error.
app.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d{0,9}$/.test(id)) return res.status(404).json({ error: 'Event not found.' });
  next();
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

function validateEventPayload(body, { requireFuture = false } = {}) {
  const errors = {};
  const title = (body.title ?? '').toString().trim();
  const description = (body.description ?? '').toString().trim();
  const location = (body.location ?? '').toString().trim();
  const startsAt = (body.startsAt ?? '').toString();
  const capacity = Number(body.capacity);

  if (!title) errors.title = 'Title is required.';
  if (!description) errors.description = 'Description is required.';
  if (!location) errors.location = 'Location is required.';
  if (!startsAt || isNaN(Date.parse(startsAt))) {
    errors.startsAt = 'A valid date and time is required.';
  } else if (requireFuture && Date.parse(startsAt) < Date.now()) {
    errors.startsAt = 'The event must start in the future.';
  }
  if (!Number.isInteger(capacity) || capacity <= 0) {
    errors.capacity = 'Capacity must be a whole number of at least 1.';
  }

  return { errors, values: { title, description, location, startsAt, capacity } };
}

app.get('/api/events', async (_req, res) => {
  const { rows } = await db.query(`
    SELECT e.*,
      (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'yes') AS yes_count,
      (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
    FROM events e
    ORDER BY e.starts_at ASC
  `);
  res.json(rows);
});

app.get('/api/events/:id', async (req, res) => {
  const { rows } = await db.query(
    `SELECT e.*,
      (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'yes') AS yes_count,
      (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id) AS rsvp_count
    FROM events e WHERE e.id = $1`,
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Event not found.' });
  res.json(rows[0]);
});

app.post('/api/events', async (req, res) => {
  const { errors, values } = validateEventPayload(req.body ?? {}, { requireFuture: true });
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
  }
  const { rows } = await db.query(
    `INSERT INTO events (title, description, starts_at, location, capacity)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [values.title, values.description, values.startsAt, values.location, values.capacity]
  );
  res.status(201).json(rows[0]);
});

app.put('/api/events/:id', async (req, res) => {
  const existing = await db.query('SELECT * FROM events WHERE id = $1', [req.params.id]);
  if (existing.rows.length === 0) return res.status(404).json({ error: 'Event not found.' });

  const { errors, values } = validateEventPayload(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
  }

  // Don't let an edit shrink capacity below the yes RSVPs already in.
  const yes = await db.query(
    `SELECT COUNT(*)::int AS n FROM rsvps WHERE event_id = $1 AND status = 'yes'`,
    [req.params.id]
  );
  if (values.capacity < yes.rows[0].n) {
    return res.status(400).json({
      error: `Capacity can't be lower than the ${yes.rows[0].n} yes RSVP${yes.rows[0].n === 1 ? '' : 's'} already received.`,
      fields: { capacity: `Must be at least ${yes.rows[0].n}.` },
    });
  }

  const { rows } = await db.query(
    `UPDATE events SET title = $1, description = $2, starts_at = $3, location = $4, capacity = $5
     WHERE id = $6 RETURNING *`,
    [values.title, values.description, values.startsAt, values.location, values.capacity, req.params.id]
  );
  res.json(rows[0]);
});

app.delete('/api/events/:id', async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM events WHERE id = $1', [req.params.id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Event not found.' });
  res.status(204).end();
});

app.get('/api/events/:id/rsvps', async (req, res) => {
  const { rows } = await db.query(
    'SELECT id, attendee_name, status, created_at FROM rsvps WHERE event_id = $1 ORDER BY created_at DESC',
    [req.params.id]
  );
  res.json(rows);
});

app.post('/api/events/:id/rsvps', async (req, res) => {
  const event = await db.query('SELECT * FROM events WHERE id = $1', [req.params.id]);
  if (event.rows.length === 0) return res.status(404).json({ error: 'Event not found.' });

  const errors = {};
  const name = (req.body?.attendeeName ?? '').toString().trim();
  const email = (req.body?.email ?? '').toString().trim().toLowerCase();
  const status = req.body?.status;

  if (!name) errors.attendeeName = 'Name is required.';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  if (status !== 'yes' && status !== 'no') errors.status = 'Choose Yes or No.';
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
  }

  const yes = await db.query(
    `SELECT COUNT(*)::int AS n FROM rsvps WHERE event_id = $1 AND status = 'yes'`,
    [req.params.id]
  );

  if (status === 'yes') {
    const prior = await db.query(
      `SELECT status FROM rsvps WHERE event_id = $1 AND email = $2`,
      [req.params.id, email]
    );
    const wasYes = prior.rows.length > 0 && prior.rows[0].status === 'yes';
    // A yes only consumes a seat if this email isn't already counted as yes.
    if (!wasYes && yes.rows[0].n >= event.rows[0].capacity) {
      return res.status(409).json({ error: 'Event full', fields: { status: 'This event is full — no more yes RSVPs.' } });
    }
  }

  await db.query(
    `INSERT INTO rsvps (event_id, attendee_name, email, status) VALUES ($1, $2, $3, $4)
     ON CONFLICT (event_id, email) DO UPDATE SET attendee_name = EXCLUDED.attendee_name, status = EXCLUDED.status`,
    [req.params.id, name, email, status]
  );

  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS yes_count,
            (SELECT COUNT(*)::int FROM rsvps WHERE event_id = $1) AS rsvp_count
     FROM rsvps WHERE event_id = $1 AND status = 'yes'`,
    [req.params.id]
  );
  res.status(201).json({ ok: true, ...rows[0] });
});

// Last-resort error handler: JSON only, no stack traces or file paths in responses.
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  const message = status === 413 ? 'That request is too large.'
    : status === 400 ? 'The request body is not valid JSON.'
    : 'Something went wrong on the server. Please try again.';
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`RSVP API listening on http://localhost:${PORT}`);
});
