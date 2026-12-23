import { useState } from 'react';
import { api } from '../api.js';
import { ISSUE_TYPES } from '../constants.js';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { Icon } from './Icons.jsx';
import PhotoPicker from './PhotoPicker.jsx';

const EMERGENCY = [
  { label: 'משטרה 100', number: '100' },
  { label: 'מד״א 101', number: '101' },
  { label: 'כיבוי אש 102', number: '102' },
];

const EMPTY_FORM = { issue: ISSUE_TYPES[0].label, note: '', photo: '' };

function locate() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => resolve(null),
      { timeout: 6000 },
    );
  });
}

export default function SosButton() {
  const { selected } = useVehicles();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [nearest, setNearest] = useState(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  function close() {
    setOpen(false);
    setSent(false);
    setNearest(null);
    setError('');
    setForm(EMPTY_FORM);
  }

  async function send() {
    setSending(true);
    setError('');
    try {
      const coords = await locate();
      await api.post('/sos', {
        ...form,
        vehicle_id: selected?.id ?? null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      });

      const query = new URLSearchParams({ radius: 'all' });
      if (coords) {
        query.set('lat', String(coords.lat));
        query.set('lng', String(coords.lng));
      }
      const data = await api.get(`/garages?${query.toString()}`);
      setNearest(data.garages[0] ?? null);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="sos-fab"
        onClick={() => setOpen(true)}
        title="קריאה לעזרה"
      >
        <Icon name="bell" size={18} />
        SOS
      </button>

      {open && (
        <div className="sos-overlay" role="presentation" onClick={close}>
          <div
            className="sos-modal"
            role="dialog"
            aria-modal="true"
            aria-label="קריאה לעזרה"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sos-head">
              <h2>קריאה לעזרה</h2>
              <button type="button" className="icon-btn" onClick={close} title="סגירה">
                <Icon name="close" size={16} />
              </button>
            </div>

            <p className="muted">
              באירוע חירום התקשרו קודם למספרי החירום. אחר כך אפשר לשלוח למוסך קריאה עם התמונה
              והמיקום.
            </p>

            <div className="sos-emergency">
              {EMERGENCY.map((item) => (
                <a key={item.number} className="btn btn-small btn-danger-ghost" href={`tel:${item.number}`}>
                  <Icon name="bell" size={15} />
                  {item.label}
                </a>
              ))}
            </div>

            {sent ? (
              <>
                <div className="sos-sent">
                  <strong>הקריאה נרשמה.</strong> נשמור אותה עם המיקום והתמונה שצירפתם.
                  {nearest && (
                    <>
                      {' '}
                      המוסך הקרוב ברשימה: <strong>{nearest.name}</strong>
                      {nearest.distance_km != null ? ` (${nearest.distance_km} ק״מ)` : ''}.
                    </>
                  )}
                </div>
                <button type="button" className="btn btn-primary" onClick={close}>
                  סגירה
                </button>
              </>
            ) : (
              <>
                <label className="field">
                  <span>מה קרה?</span>
                  <select
                    value={form.issue}
                    onChange={(event) => setForm((prev) => ({ ...prev, issue: event.target.value }))}
                  >
                    {ISSUE_TYPES.map((issue) => (
                      <option key={issue.id} value={issue.label}>
                        {issue.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>מה קורה עכשיו?</span>
                  <textarea
                    rows="2"
                    placeholder="לדוגמה: נורית שמן דולקת, הרכב בצד הדרך…"
                    value={form.note}
                    onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                  />
                </label>

                <PhotoPicker
                  label="תמונת מצב"
                  value={form.photo}
                  camera
                  onChange={(photo) => setForm((prev) => ({ ...prev, photo }))}
                  hint="צלמו את נורית האזהרה או את הרכב"
                />

                {error && <p className="form-error">{error}</p>}

                <button type="button" className="btn btn-primary btn-block" onClick={send} disabled={sending}>
                  {sending ? 'שולח…' : 'שליחת קריאה לעזרה'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
