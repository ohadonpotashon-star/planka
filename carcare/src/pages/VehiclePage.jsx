import { useEffect, useState } from 'react';
import { Icon } from '../components/Icons.jsx';
import PhotoPicker from '../components/PhotoPicker.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { expiryStatus } from '../utils.js';

const EMPTY_FORM = {
  photo: '',
  nickname: '',
  make: '',
  model: '',
  year: '',
  plate: '',
  current_km: '',
  insurance_expiry: '',
  test_expiry: '',
};

function toForm(vehicle) {
  return {
    photo: vehicle.photo ?? '',
    nickname: vehicle.nickname ?? '',
    make: vehicle.make ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year ?? '',
    plate: vehicle.plate ?? '',
    current_km: vehicle.current_km ?? '',
    insurance_expiry: vehicle.insurance_expiry ?? '',
    test_expiry: vehicle.test_expiry ?? '',
  };
}

function ExpiryHint({ value }) {
  const status = expiryStatus(value);
  if (!status) return null;
  return <span className={`pill pill-${status.tone}`}>{status.label}</span>;
}

export default function VehiclePage() {
  const { selected, vehicles, loading, createVehicle, updateVehicle, removeVehicle } = useVehicles();
  const [mode, setMode] = useState('edit');
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'create') {
      setForm(EMPTY_FORM);
    } else if (selected) {
      setForm(toForm(selected));
    }
  }, [mode, selected]);

  const update = (key) => (event) => {
    setSaved(false);
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const isCreate = mode === 'create' || !selected;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isCreate) {
        await createVehicle(form);
        setMode('edit');
      } else {
        await updateVehicle(selected.id, form);
      }
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!selected) return;
    if (!window.confirm(`למחוק את "${selected.nickname}" ואת כל ההיסטוריה שלו? הפעולה אינה הפיכה.`)) {
      return;
    }
    try {
      await removeVehicle(selected.id);
      setMode(vehicles.length > 1 ? 'edit' : 'create');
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

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>{isCreate ? 'הוספת רכב' : 'הרכב שלי'}</h1>
          <p className="page-sub">
            {isCreate
              ? 'הפרטים האלה מפעילים את התזכורות וההיסטוריה'
              : 'פרטי הרכב, תאריכי הביטוח והטסט'}
          </p>
        </div>
        {!isCreate && (
          <div className="page-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setMode('create')}>
              <Icon name="plus" size={18} />
              הוספת רכב נוסף
            </button>
          </div>
        )}
      </section>

      <form className="card form-card" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="field-wide">
            <PhotoPicker
              label="תמונת הרכב"
              value={form.photo}
              onChange={(photo) => {
                setSaved(false);
                setForm((prev) => ({ ...prev, photo }));
              }}
              hint="JPG, PNG או WEBP עד 4MB"
            />
          </div>
          <label className="field">
            <span>שם לרכב</span>
            <input
              type="text"
              placeholder="לדוגמה: הסיוויק שלי"
              value={form.nickname}
              onChange={update('nickname')}
              required
            />
          </label>
          <label className="field">
            <span>מספר רישוי</span>
            <input
              type="text"
              placeholder="12-345-67"
              value={form.plate}
              onChange={update('plate')}
            />
          </label>
          <label className="field">
            <span>יצרן</span>
            <input type="text" placeholder="הונדה" value={form.make} onChange={update('make')} />
          </label>
          <label className="field">
            <span>דגם</span>
            <input type="text" placeholder="סיוויק" value={form.model} onChange={update('model')} />
          </label>
          <label className="field">
            <span>שנת ייצור</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="2019"
              maxLength="4"
              value={form.year}
              onChange={update('year')}
            />
          </label>
          <label className="field">
            <span>קילומטראז׳ נוכחי</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="82000"
              value={form.current_km}
              onChange={update('current_km')}
            />
          </label>
          <label className="field">
            <span>תוקף ביטוח</span>
            <input
              type="date"
              value={form.insurance_expiry}
              onChange={update('insurance_expiry')}
            />
            <ExpiryHint value={form.insurance_expiry} />
          </label>
          <label className="field">
            <span>תוקף טסט</span>
            <input type="date" value={form.test_expiry} onChange={update('test_expiry')} />
            <ExpiryHint value={form.test_expiry} />
          </label>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'שומר…' : isCreate ? 'הוספת הרכב' : 'שמירת שינויים'}
          </button>
          {!isCreate && (
            <button type="button" className="btn btn-danger-ghost" onClick={handleDelete}>
              <Icon name="trash" size={16} />
              מחיקת הרכב
            </button>
          )}
          {saved && <span className="saved-note">הפרטים נשמרו ✓</span>}
        </div>
      </form>

      <section className="card panel info-panel">
        <header className="panel-head">
          <h2>למה לתעד?</h2>
        </header>
        <p className="muted">
          רכב עם היסטוריית טיפולים מסודרת ותאריכי ביטוח וטסט מתועדים נמכר בקלות וביותר כסף. כל מה
          שתזינו כאן — נשמר אוטומטית ויהיה זמין לכם ביום המכירה.
        </p>
      </section>
    </div>
  );
}
