import crypto from 'node:crypto';
import express from 'express';
import { db, nowIso } from './db.js';
import { distanceKm, GARAGES } from './garages.js';
import { ISSUES } from './issues.js';
import { imagePath, saveImage } from './uploads.js';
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

api.use(express.json({ limit: '5mb' }));
api.use(attachUser);

const wrap = (handler) => (req, res) => {
  try {
    handler(req, res);
  } catch (error) {
    if (error?.status) {
      return res.status(error.status).json({ error: error.message });
    }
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

// A photo arrives either as a fresh data URL or as the file name of an upload
// that is already stored.
function photoValue(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (text.startsWith('data:image/')) return saveImage(text);
  return /^[a-f0-9-]{36}\.(?:jpg|png|webp)$/.test(text) ? text : null;
}

function newReferralCode() {
  return `CL${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function vehiclePayload(body) {
  return {
    photo: photoValue(body.photo),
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

    const referral = clean(req.body.referral, 20).toUpperCase();
    const referrer = referral
      ? db.prepare('SELECT referral_code FROM users WHERE referral_code = ?').get(referral)
      : null;

    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, created_at, referral_code, referred_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        name,
        email,
        hashPassword(password),
        nowIso(),
        newReferralCode(),
        referrer ? referrer.referral_code : null,
      );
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
           (user_id, photo, nickname, make, model, year, plate, current_km, insurance_expiry, test_expiry, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.user.id,
        payload.photo,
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
              current_km = ?, insurance_expiry = ?, test_expiry = ?, photo = ?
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
      payload.photo,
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
        `INSERT INTO appointments
           (vehicle_id, date, time, type, garage, notes, status, created_at, photo, payment_method, price_estimate)
         VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?)`,
      )
      .run(
        vehicle.id,
        date,
        clean(req.body.time, 5),
        type,
        clean(req.body.garage, 80),
        clean(req.body.notes, 500),
        nowIso(),
        photoValue(req.body.photo),
        clean(req.body.payment_method, 20) === 'online' ? 'online' : 'garage',
        numOrNull(req.body.price_estimate),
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

// --- Trips --------------------------------------------------------------

api.get(
  '/vehicles/:id/trips',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    res.json(
      db
        .prepare('SELECT * FROM trips WHERE vehicle_id = ? ORDER BY ended_at DESC, id DESC')
        .all(vehicle.id),
    );
  }),
);

api.post(
  '/vehicles/:id/trips',
  requireAuth,
  wrap((req, res) => {
    const vehicle = ownedVehicle(req, req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'רכב לא נמצא' });

    const distance = Math.round((Number(req.body.distance_km) || 0) * 10) / 10;
    if (!(distance > 0) || distance > 2000) {
      return res.status(400).json({ error: 'מרחק הנסיעה אינו תקין' });
    }

    const endedAt = clean(req.body.ended_at, 40) || nowIso();
    const startedAt = clean(req.body.started_at, 40) || endedAt;
    const info = db
      .prepare(
        `INSERT INTO trips (vehicle_id, started_at, ended_at, distance_km, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(vehicle.id, startedAt, endedAt, distance, nowIso());

    const nextKm = Math.round((Number(vehicle.current_km) || 0) + distance);
    db.prepare('UPDATE vehicles SET current_km = ? WHERE id = ?').run(nextKm, vehicle.id);

    const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);
    res.status(201).json({
      trip: db.prepare('SELECT * FROM trips WHERE id = ?').get(Number(info.lastInsertRowid)),
      vehicle: shapeVehicle(updated),
    });
  }),
);

// --- Tips ---------------------------------------------------------------

api.get('/tips', (_req, res) => {
  res.json({ categories: TIP_CATEGORIES, tips: TIPS });
});

// --- Garages ------------------------------------------------------------

api.get('/garages', (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const hasLocation =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180;
  const filter = String(req.query.filter || 'all');
  const radius = String(req.query.radius || '15');
  const maxKm = radius === 'all' ? Infinity : Number(radius) || 15;

  const garages = GARAGES.filter((garage) => {
    if (filter === 'subaru') return garage.subaru;
    if (filter === 'authorized') return garage.authorized;
    return true;
  })
    .map((garage) => ({
      ...garage,
      distance_km: hasLocation ? distanceKm(lat, lng, garage.lat, garage.lng) : null,
    }))
    .filter((garage) => !hasLocation || garage.distance_km <= maxKm)
    .sort((a, b) =>
      hasLocation ? a.distance_km - b.distance_km : a.city.localeCompare(b.city, 'he'),
    );

  res.json({ has_location: hasLocation, garages, sample_data: true });
});

// --- Issues & benefits --------------------------------------------------

api.get('/issues', (_req, res) => {
  res.json(ISSUES);
});

api.get(
  '/benefits',
  requireAuth,
  wrap((req, res) => {
    const stored = db.prepare('SELECT referral_code FROM users WHERE id = ?').get(req.user.id);
    let code = stored?.referral_code;
    if (!code) {
      code = newReferralCode();
      db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(code, req.user.id);
    }

    const servicesCount = db
      .prepare(
        `SELECT COUNT(*) AS count
           FROM services JOIN vehicles ON vehicles.id = services.vehicle_id
          WHERE vehicles.user_id = ?`,
      )
      .get(req.user.id).count;
    const friendsJoined = db
      .prepare('SELECT COUNT(*) AS count FROM users WHERE referred_by = ?')
      .get(code).count;

    res.json({
      services_count: servicesCount,
      discount_percent: servicesCount >= 1 ? 10 : 0,
      referral_code: code,
      friends_joined: friendsJoined,
    });
  }),
);

// --- SOS ----------------------------------------------------------------

api.post(
  '/sos',
  requireAuth,
  wrap((req, res) => {
    const vehicle = req.body.vehicle_id ? ownedVehicle(req, req.body.vehicle_id) : null;
    const info = db
      .prepare(
        `INSERT INTO sos_requests (user_id, vehicle_id, issue, note, photo, lat, lng, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      )
      .run(
        req.user.id,
        vehicle?.id ?? null,
        clean(req.body.issue, 60),
        clean(req.body.note, 500),
        photoValue(req.body.photo),
        numOrNull(req.body.lat),
        numOrNull(req.body.lng),
        nowIso(),
      );

    res
      .status(201)
      .json(db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(Number(info.lastInsertRowid)));
  }),
);

// --- Uploads ------------------------------------------------------------

api.post(
  '/uploads',
  requireAuth,
  wrap((req, res) => {
    res.status(201).json({ file: saveImage(req.body?.data) });
  }),
);

api.get('/uploads/:file', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'נדרשת התחברות' });

  const name = req.params.file;
  const full = imagePath(name);
  const owned =
    full &&
    (db
      .prepare('SELECT 1 AS ok FROM vehicles WHERE photo = ? AND user_id = ?')
      .get(name, req.user.id) ||
      db
        .prepare(
          `SELECT 1 AS ok
             FROM appointments JOIN vehicles ON vehicles.id = appointments.vehicle_id
            WHERE appointments.photo = ? AND vehicles.user_id = ?`,
        )
        .get(name, req.user.id) ||
      db
        .prepare('SELECT 1 AS ok FROM sos_requests WHERE photo = ? AND user_id = ?')
        .get(name, req.user.id));

  if (!owned) return res.status(404).json({ error: 'התמונה לא נמצאה' });
  res.sendFile(full);
});
