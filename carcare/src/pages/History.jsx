import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { formatCurrency, formatDate, formatKm, todayIso } from '../utils.js';

const SERVICE_TYPES = [
  'טיפול תקופתי',
  'החלפת שמן ומסננים',
  'צמיגים',
  'בלמים',
  'מצבר',
  'טסט',
  'מיזוג אוויר',
  'תיקון',
  'אחר',
];

const EMPTY_FORM = {
  date: todayIso(),
  km: '',
  type: SERVICE_TYPES[0],
  garage: '',
  cost: '',
  description: '',
};

export default function History() {
  const { selected: vehicle, loading } = useVehicles();
  const [services, setServices] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!vehicle) {
      setServices([]);
      return undefined;
    }
    let cancelled = false;
    api
      .get(`/vehicles/${vehicle.id}/services`)
      .then((list) => {
        if (!cancelled) setServices(list);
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
      const created = await api.post(`/vehicles/${vehicle.id}/services`, form);
      setServices((prev) => [created, ...prev]);
      setForm({ ...EMPTY_FORM, date: todayIso() });
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(service) {
    if (!window.confirm(`למחוק את הרשומה "${service.type}"?`)) return;
    try {
      await api.del(`/services/${service.id}`);
      setServices((prev) => prev.filter((item) => item.id !== service.id));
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
          <Icon name="wrench" size={32} />
        </span>
        <h2>צריך קודם להוסיף רכב</h2>
        <p>היסטוריית הטיפולים נשמרת לכל רכב בנפרד. הוסיפו רכב כדי להתחיל לתעד.</p>
        <Link className="btn btn-primary" to="/vehicle">
          הוספת רכב
        </Link>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>היסטוריית טיפולים</h1>
          <p className="page-sub">
            {vehicle.nickname} · {services.length} רשומות מתועדות
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowForm((open) => !open)}
          >
            <Icon name={showForm ? 'close' : 'plus'} size={18} />
            {showForm ? 'סגירה' : 'הוספת טיפול'}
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
              <span>קילומטראז׳</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="לדוגמה: 82000"
                value={form.km}
                onChange={update('km')}
              />
            </label>
            <label className="field">
              <span>סוג טיפול</span>
              <select value={form.type} onChange={update('type')}>
                {SERVICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>מוסך</span>
              <input
                type="text"
                placeholder="שם המוסך"
                value={form.garage}
                onChange={update('garage')}
              />
            </label>
            <label className="field">
              <span>עלות (₪)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0"
                value={form.cost}
                onChange={update('cost')}
              />
            </label>
            <label className="field field-wide">
              <span>תיאור</span>
              <textarea
                rows="3"
                placeholder="מה נעשה? חלקים שהוחלפו, הערות לפעם הבאה…"
                value={form.description}
                onChange={update('description')}
              />
            </label>
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'שומר…' : 'שמירת הטיפול'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
              ביטול
            </button>
          </div>
        </form>
      )}

      {services.length === 0 ? (
        <div className="empty-state card">
          <span className="empty-icon">
            <Icon name="clipboard" size={32} />
          </span>
          <h2>עוד אין רשומות</h2>
          <p>
            כל טיפול שתרשמו נשמר בהיסטוריה המסודרת של הרכב — וזה בדיוק מה שמוכיח לקונה שהרכב טופל
            בזמן.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Icon name="plus" size={18} />
            רישום הטיפול הראשון
          </button>
        </div>
      ) : (
        <ol className="timeline">
          {services.map((service) => (
            <li key={service.id} className="timeline-item">
              <span className="timeline-dot" />
              <article className="card timeline-card">
                <header className="timeline-head">
                  <span className="tag">{service.type}</span>
                  <time>{formatDate(service.date)}</time>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => handleDelete(service)}
                    title="מחיקה"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </header>

                {service.description && <p className="timeline-desc">{service.description}</p>}

                <footer className="timeline-meta">
                  {service.garage && (
                    <span>
                      <Icon name="wrench" size={14} />
                      {service.garage}
                    </span>
                  )}
                  {service.km != null && (
                    <span>
                      <Icon name="gauge" size={14} />
                      {formatKm(service.km)}
                    </span>
                  )}
                  {service.cost != null && (
                    <span>
                      <Icon name="chart" size={14} />
                      {formatCurrency(service.cost)}
                    </span>
                  )}
                </footer>
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
