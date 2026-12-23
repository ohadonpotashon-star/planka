import express from 'express';
import { db, nowIso } from './db.js';
import {
  attachUser,
  clearSessionCookie,
  createSession,
  destroySession,
  hashPassword,
  sessionCookie,
  verifyPassword,
} from './auth.js';
import { TIP_CATEGORIES, TIPS } from './tips.js';

export const api = express.Router();

api.use(express.json({ limit: '100kb' }));
api.use(attachUser);

const wrap = (handler) => (req, res) => {
  try {
    handler(req, res);
  } catch (error) {
    console.error('[api]', error);
    res.status(500).json({ error: 'שגיאת שרת, נסו שוב' });
  }
};

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'נדרשת התחברות' });
  next();
}

const clean = (value, max = 500) => String(value ?? '').trim().slice(0, max);

function numOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function dateOrNull(value) {
  const text = clean(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function shapeVehicle(row) {
  const { user_id: _userId, ...vehicle } = row;
  return vehicle;
}

function vehiclePayload(body) {
  return {
    nickname: clean(body.nickname, 60),
    make: clean(body.make, 60),
    model: clean(body.model, 60),
    year: clean(body.year, 4),
    plate: clean(body.plate, 20),
    current_km: numOrNull(body.current_km),
    insurance_expiry: dateOrNull(body.insurance_expiry),
    test_expiry: dateOrNull(body.test_expiry),
  };
}

function ownedVehicle(req, id) {
  return db
    .prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?')
    .get(Number(id), req.user.id);
}

// --- Auth ---------------------------------------------------------------

api.post(
  '/auth/register',
  wrap((req, res) => {
    const name = clean(req.body.name, 80);
    const email = clean(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || password.length < 6) {
      return res.status(400).json({ error: 'נא למלא שם, אימייל וסיסמה באורך 6 תווים לפחות' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'כתובת אימייל לא תקינה' });
    }
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
      return res.status(409).json({ error: 'כבר קיים חשבון עם האימייל הזה' });
    }

    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(name, email, hashPassword(password), nowIso());
    const userId = Number(info.lastInsertRowid);
    res.setHeader('Set-Cookie', sessionCookie(createSession(userId)));
    res.status(201).json({ user: { id: userId, name, email } });
  }),
);

api.post(
  '/auth/login',
  wrap((req, res) => {
    const email = clean(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'אימייל או סיסמה שגויים' });
    }

    res.setHeader('Set-Cookie', sessionCookie(createSession(user.id)));
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  }),
);

api.post(
  '/auth/logout',
  wrap((req, res) => {
    destroySession(req.sessionToken);
    res.setHeader('Set-Cookie', clearSessionCookie());
    res.status(204).end();
  }),
);

api.get('/auth/me', (req, res) => {
  res.json({ user: req.user ? { id: req.user.id, name: req.user.name, email: req.user.email } : null });
});

// --- Vehicles -----------------------------------------------------------

api.get(
  '/vehicles',
  requireAuth,
  wrap((req, res) => {
    const rows = db
      .prepare('SELECT * FROM vehicles WHERE user_id = ? ORDER BY id ASC')
      .all(req.user.id);
    res.json(rows.map(shapeVehicle));
  }),
);

api.post(
  '/vehicles',
  requireAuth,
  wrap((req, res) => {
    const payload = vehiclePayload(req.body);
    if (!payload.nickname) return res.status(400).json({ error: 'נא לתת שם לרכב' });

    const info = db
      .prepare(
        `INSERT INTO vehicles
           (user_id, nickname, make, model, year, plate, current_km, insurance_expiry, test_expiry, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.user.id,
        payload.nickname,
        payload.make,
        payload.model,
        payload.year,
        payload.plate,
        payload.current_km,
        payload.insurance_expiry,
        payload.test_expiry,
        nowIso(),
      );

    const row = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json(shapeVehicle(row));
  }),
);

api.patch(
  '/vehicles/:id',
  requireAuth,
  wrap((req, res) => {
    const existing = ownedVehicle(req, req.params.id);
    if (!existing) return res.status(404).json({ error: 'רכב לא נמצא' });

    const payload = vehiclePayload({ ...existing, ...req.body });
    if (!payload.nickname) return res.status(400).json({ error: 'נא לתת שם לרכב' });

    db.prepare(
      `UPDATE vehicles
          SET nickname = ?, make = ?, model = ?, year = ?, plate = ?,
              current_km = ?, insurance_expiry = ?, test_expiry = ?
        WHERE id = ?`,
    ).run(
      payload.nickname,
      payload.make,
      payload.model,
      payload.year,
      payload.plate,
      payload.current_km,
      payload.insurance_expiry,
      payload.test_expiry,
      existing.id,
    );

    const row = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(existing.id);
    res.json(shapeVehicle(row));
  }),
);

api.delete(
  '/vehicles/:id',
  requireAuth,
  wrap((req, res) => {
    const existing = ownedVehicle(req, req.params.id);
    if (!existing) return res.status(404).json({ error: 'רכב לא נמצא' });
    db.prepare('DELETE FROM vehicles WHERE id = ?').run(existing.id);
    res.status(204).end();
  }),
);

// --- Service history ----------------------------------------------------

api.get(
  '/vehicles/:id/services',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    const rows = db
      .prepare('SELECT * FROM services WHERE vehicle_id = ? ORDER BY date DESC, id DESC')
      .all(vehicle.id);
    res.json(rows);
  }),
);

api.post(
  '/vehicles/:id/services',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    const type = clean(req.body.type, 60);
    if (!type) return res.status(400).json({ error: 'נא לבחור סוג טיפול' });

    const info = db
      .prepare(
        `INSERT INTO services (vehicle_id, date, km, type, garage, description, cost, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        vehicle.id,
        dateOrNull(req.body.date) || new Date().toISOString().slice(0, 10),
        numOrNull(req.body.km),
        type,
        clean(req.body.garage, 80),
        clean(req.body.description, 1000),
        numOrNull(req.body.cost),
        nowIso(),
      );

    res
      .status(201)
      .json(db.prepare('SELECT * FROM services WHERE id = ?').get(Number(info.lastInsertRowid)));
  }),
);

api.delete(
  '/services/:id',
  requireAuth,
  wrap((req, res) => {
    const row = db
      .prepare(
        `SELECT services.id
           FROM services JOIN vehicles ON vehicles.id = services.vehicle_id
          WHERE services.id = ? AND vehicles.user_id = ?`,
      )
      .get(Number(req.params.id), req.user.id);
    if (!row) return res.status(404).json({ error: 'רשומה לא נמצאה' });

    db.prepare('DELETE FROM services WHERE id = ?').run(row.id);
    res.status(204).end();
  }),
);

// --- Appointments -------------------------------------------------------

api.get(
  '/vehicles/:id/appointments',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    const rows = db
      .prepare('SELECT * FROM appointments WHERE vehicle_id = ? ORDER BY date ASC, time ASC, id ASC')
      .all(vehicle.id);
    res.json(rows);
  }),
);

api.post(
  '/vehicles/:id/appointments',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    const type = clean(req.body.type, 60);
    const date = dateOrNull(req.body.date);
    if (!type || !date) return res.status(400).json({ error: 'נא לבחור תאריך וסוג טיפול' });

    const info = db
      .prepare(
        `INSERT INTO appointments (vehicle_id, date, time, type, garage, notes, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
      )
      .run(
        vehicle.id,
        date,
        clean(req.body.time, 5),
        type,
        clean(req.body.garage, 80),
        clean(req.body.notes, 500),
        nowIso(),
      );

    res
      .status(201)
      .json(
        db.prepare('SELECT * FROM appointments WHERE id = ?').get(Number(info.lastInsertRowid)),
      );
  }),
);

api.patch(
  '/appointments/:id',
  requireAuth,
  wrap((req, res) => {
    const row = db
      .prepare(
        `SELECT appointments.id
           FROM appointments JOIN vehicles ON vehicles.id = appointments.vehicle_id
          WHERE appointments.id = ? AND vehicles.user_id = ?`,
      )
      .get(Number(req.params.id), req.user.id);
    if (!row) return res.status(404).json({ error: 'תור לא נמצא' });

    const status = clean(req.body.status, 20);
    if (!['scheduled', 'done', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'סטטוס לא תקין' });
    }

    db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, row.id);
    res.json(db.prepare('SELECT * FROM appointments WHERE id = ?').get(row.id));
  }),
);

api.delete(
  '/appointments/:id',
  requireAuth,
  wrap((req, res) => {
    const row = db
      .prepare(
        `SELECT appointments.id
           FROM appointments JOIN vehicles ON vehicles.id = appointments.vehicle_id
          WHERE appointments.id = ? AND vehicles.user_id = ?`,
      )
      .get(Number(req.params.id), req.user.id);
    if (!row) return res.status(404).json({ error: 'תור לא נמצא' });

    db.prepare('DELETE FROM appointments WHERE id = ?').run(row.id);
    res.status(204).end();
  }),
);

// --- Tips ---------------------------------------------------------------

api.get('/tips', (_req, res) => {
  res.json({ categories: TIP_CATEGORIES, tips: TIPS });
});
