import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import PhotoPicker, { photoSrc } from '../components/PhotoPicker.jsx';
import { ISSUE_TYPES, PAYMENT_METHODS, issueFor, paymentLabel } from '../constants.js';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { formatCurrency, formatDate, todayIso } from '../utils.js';

const EMPTY_FORM = {
  date: todayIso(),
  time: '09:00',
  type: ISSUE_TYPES[0].label,
  garage: '',
  notes: '',
  photo: '',
  payment_method: 'garage',
};

const STATUS_LABELS = {
  scheduled: 'ממתין',
  done: 'בוצע',
  cancelled: 'בוטל',
};

function AppointmentCard({ appointment, onStatus, onDelete }) {
  return (
    <article className={`card appointment status-${appointment.status}`}>
      <div className="appointment-date">
        <strong>{appointment.date.slice(8, 10)}</strong>
        <span>{formatDate(appointment.date)}</span>
        {appointment.time && <em>{appointment.time}</em>}
      </div>

      <div className="appointment-body">
        <header>
          <h3>{appointment.type}</h3>
          <span
            className={`pill pill-${appointment.status === 'done' ? 'ok' : appointment.status === 'cancelled' ? 'muted' : 'info'}`}
          >
            {STATUS_LABELS[appointment.status]}
          </span>
        </header>
        {appointment.garage && (
          <p className="appointment-meta">
            <Icon name="wrench" size={14} />
            {appointment.garage}
          </p>
        )}
        <p className="appointment-meta">
          <Icon name="chart" size={14} />
          {paymentLabel(appointment.payment_method)}
          {appointment.price_estimate != null
            ? ` · אומדן ${formatCurrency(appointment.price_estimate)}`
            : ''}
        </p>
        {appointment.notes && <p className="appointment-notes">{appointment.notes}</p>}
        {appointment.photo && (
          <a
            className="appointment-photo"
            href={photoSrc(appointment.photo)}
            target="_blank"
            rel="noreferrer"
          >
            <img src={photoSrc(appointment.photo)} alt="תמונת התקלה שנשלחה למוסך" />
            <span>התמונה שנשלחה למוסך</span>
          </a>
        )}
      </div>

      <div className="appointment-actions">
        {appointment.status === 'scheduled' && (
          <>
            <button
              type="button"
              className="btn btn-small btn-ok"
              onClick={() => onStatus(appointment, 'done')}
            >
              <Icon name="check" size={15} />
              בוצע
            </button>
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => onStatus(appointment, 'cancelled')}
            >
              ביטול
            </button>
          </>
        )}
        <button
          type="button"
          className="icon-btn danger"
          onClick={() => onDelete(appointment)}
          title="מחיקה"
        >
          <Icon name="trash" size={16} />
        </button>
      </div>
    </article>
  );
}

export default function Appointments() {
  const { selected: vehicle, loading } = useVehicles();
  const [searchParams] = useSearchParams();
  const preselectedGarage = searchParams.get('garage') ?? '';
  const [appointments, setAppointments] = useState([]);
  const [garages, setGarages] = useState([]);
  const [benefits, setBenefits] = useState(null);
  const [showForm, setShowForm] = useState(Boolean(preselectedGarage));
  const [form, setForm] = useState({ ...EMPTY_FORM, garage: preselectedGarage });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/garages?radius=all')
      .then((data) => setGarages(data.garages))
      .catch(() => {});
    api.get('/benefits').then(setBenefits).catch(() => {});
  }, []);

  useEffect(() => {
    if (!vehicle) {
      setAppointments([]);
      return undefined;
    }
    let cancelled = false;
    api
      .get(`/vehicles/${vehicle.id}/appointments`)
      .then((list) => {
        if (!cancelled) setAppointments(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [vehicle]);

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const issue = issueFor(form.type);
  const discountPercent = benefits?.discount_percent ?? 0;
  const estimate = Math.round(issue.estimate * (1 - discountPercent / 100));

  async function handleSubmit(event) {
    event.preventDefault();
    if (!vehicle) return;
    setBusy(true);
    setError('');
    try {
      const created = await api.post(`/vehicles/${vehicle.id}/appointments`, {
        ...form,
        price_estimate: estimate,
      });
      setAppointments((prev) =>
        [...prev, created].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
      );
      setForm({ ...EMPTY_FORM, date: todayIso() });
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(appointment, status) {
    try {
      const updated = await api.patch(`/appointments/${appointment.id}`, { status });
      setAppointments((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function handleDelete(appointment) {
    if (!window.confirm(`למחוק את התור "${appointment.type}"?`)) return;
    try {
      await api.del(`/appointments/${appointment.id}`);
      setAppointments((prev) => prev.filter((item) => item.id !== appointment.id));
    } catch (err) {
      window.alert(err.message);
    }
  }

  if (loading) {
    return (
      <div className="loading-inline">
        <span className="spinner" />
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="empty-state card">
        <span className="empty-icon">
          <Icon name="calendar" size={32} />
        </span>
        <h2>צריך קודם להוסיף רכב</h2>
        <p>התורים משויכים לרכב מסוים. הוסיפו רכב כדי לקבוע את התור הראשון.</p>
        <Link className="btn btn-primary" to="/vehicle">
          הוספת רכב
        </Link>
      </div>
    );
  }

  const upcoming = appointments.filter((item) => item.status === 'scheduled');
  const past = appointments.filter((item) => item.status !== 'scheduled');

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>תורים</h1>
          <p className="page-sub">
            {vehicle.nickname} · {upcoming.length} תורים פתוחים
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowForm((open) => !open)}
          >
            <Icon name={showForm ? 'close' : 'plus'} size={18} />
            {showForm ? 'סגירה' : 'קביעת תור'}
          </button>
        </div>
      </section>

      {showForm && (
        <form className="card form-card" onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="field">
              <span>מה קרה לרכב?</span>
              <select value={form.type} onChange={update('type')}>
                {ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.label}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>מוסך</span>
              <select value={form.garage} onChange={update('garage')}>
                <option value="">בחירת מוסך מהרשימה</option>
                {garages.map((garage) => (
                  <option key={garage.id} value={garage.name}>
                    {garage.name}
                  </option>
                ))}
                {form.garage && !garages.some((garage) => garage.name === form.garage) && (
                  <option value={form.garage}>{form.garage}</option>
                )}
              </select>
            </label>
            <label className="field">
              <span>תאריך</span>
              <input type="date" value={form.date} onChange={update('date')} required />
            </label>
            <label className="field">
              <span>שעה</span>
              <input type="time" value={form.time} onChange={update('time')} />
            </label>
            <label className="field">
              <span>אופן התשלום</span>
              <select value={form.payment_method} onChange={update('payment_method')}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="field-wide">
              <PhotoPicker
                label="תמונת התקלה למוסך"
                value={form.photo}
                camera
                onChange={(photo) => setForm((prev) => ({ ...prev, photo }))}
                hint="נדלקה נורית אזהרה? צלמו אותה — המוסך יראה את התמונה עם התור"
              />
            </div>
            <label className="field field-wide">
              <span>הערות</span>
              <textarea
                rows="2"
                placeholder="למשל: להביא את רישיון הרכב, לבקש הצעת מחיר מראש…"
                value={form.notes}
                onChange={update('notes')}
              />
            </label>
          </div>

          <div className="estimate-box">
            <div className="estimate-value">
              <span>אומדן מחיר ל{issue.label}</span>
              <strong>{formatCurrency(estimate)}</strong>
            </div>
            {discountPercent > 0 && (
              <span className="pill pill-ok">כולל {discountPercent}% הנחה על הטיפול הבא</span>
            )}
            <p className="muted">אומדן בלבד — המחיר הסופי ייקבע על ידי המוסך.</p>
            {form.payment_method === 'online' && (
              <p className="muted">
                תשלום מקוון עדיין לא מחובר לסליקה, ולכן לא יבוצע חיוב. בינתיים אפשר לשלם במוסך.
              </p>
            )}
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'קובע…' : 'קביעת התור'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
              ביטול
            </button>
            <Link to="/garages" className="link-btn">
              חיפוש מוסך לפי מרחק
            </Link>
          </div>
        </form>
      )}

      <section className="stack-sm">
        <h2 className="section-title">תורים קרובים</h2>
        {upcoming.length === 0 ? (
          <div className="empty-state card compact">
            <span className="empty-icon">
              <Icon name="calendar" size={26} />
            </span>
            <h3>אין תורים פתוחים</h3>
            <p>קבעו תור למוסך מראש — ותזכורת תופיע בלוח הבקרה.</p>
            <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
              <Icon name="plus" size={18} />
              קביעת תור
            </button>
          </div>
        ) : (
          <div className="appointment-list">
            {upcoming.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                onStatus={handleStatus}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="stack-sm">
          <h2 className="section-title">היסטוריית תורים</h2>
          <div className="appointment-list">
            {past.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                onStatus={handleStatus}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
