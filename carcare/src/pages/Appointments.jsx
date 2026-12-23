import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { formatDate, todayIso } from '../utils.js';

const APPOINTMENT_TYPES = [
  'טיפול תקופתי',
  'טסט',
  'החלפת צמיגים',
  'תיקון',
  'מיזוג אוויר',
  'בדיקה לפני קנייה',
  'אחר',
];

const EMPTY_FORM = {
  date: todayIso(),
  time: '09:00',
  type: APPOINTMENT_TYPES[0],
  garage: '',
  notes: '',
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
          <span className={`pill pill-${appointment.status === 'done' ? 'ok' : appointment.status === 'cancelled' ? 'muted' : 'info'}`}>
            {STATUS_LABELS[appointment.status]}
          </span>
        </header>
        {appointment.garage && (
          <p className="appointment-meta">
            <Icon name="wrench" size={14} />
            {appointment.garage}
          </p>
        )}
        {appointment.notes && <p className="appointment-notes">{appointment.notes}</p>}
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
  const [appointments, setAppointments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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

  async function handleSubmit(event) {
    event.preventDefault();
    if (!vehicle) return;
    setBusy(true);
    setError('');
    try {
      const created = await api.post(`/vehicles/${vehicle.id}/appointments`, form);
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
      setAppointments((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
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
              <span>תאריך</span>
              <input type="date" value={form.date} onChange={update('date')} required />
            </label>
            <label className="field">
              <span>שעה</span>
              <input type="time" value={form.time} onChange={update('time')} />
            </label>
            <label className="field">
              <span>סוג טיפול</span>
              <select value={form.type} onChange={update('type')}>
                {APPOINTMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>מוסך / מקום</span>
              <input
                type="text"
                placeholder="שם המוסך"
                value={form.garage}
                onChange={update('garage')}
              />
            </label>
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

          {error && <p className="form-error">{error}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'קובע…' : 'קביעת התור'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
              ביטול
            </button>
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
