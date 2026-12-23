import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';

const FILTERS = [
  { id: 'all', label: 'כל המוסכים' },
  { id: 'subaru', label: 'מוסכי סובארו' },
  { id: 'authorized', label: 'מוסכים מורשים' },
];

const RADIUS_OPTIONS = [
  { value: '5', label: 'עד 5 ק״מ' },
  { value: '15', label: 'עד 15 ק״מ' },
  { value: '30', label: 'עד 30 ק״מ' },
  { value: 'all', label: 'גם מוסכים רחוקים יותר' },
];

export default function Garages() {
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [filter, setFilter] = useState('all');
  const [radius, setRadius] = useState('15');
  const [data, setData] = useState({ garages: [], has_location: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query = new URLSearchParams({ filter, radius });
    if (coords) {
      query.set('lat', String(coords.lat));
      query.set('lng', String(coords.lng));
    }
    api
      .get(`/garages?${query.toString()}`)
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [coords, filter, radius]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('הדפדפן הזה לא תומך באיתור מיקום');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError('לא הצלחנו לאתר את המיקום. אפשר לאשר גישה למיקום בדפדפן, או לעיין בכל המוסכים.');
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }, []);

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>מוסכים בקרבתי</h1>
          <p className="page-sub">
            מוסכי סובארו ומוסכים מורשים, עם אומדן מרחק לפי המיקום שלכם
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={locate} disabled={locating}>
            <Icon name="map" size={18} />
            {locating ? 'מאתר…' : coords ? 'עדכון המיקום שלי' : 'איתור המיקום שלי'}
          </button>
        </div>
      </section>

      {locationError && <p className="form-error">{locationError}</p>}

      {!coords && !locationError && (
        <p className="muted">
          אשרו גישה למיקום כדי לראות אומדן מרחק לכל מוסך ולמיין מהקרוב לרחוק.
        </p>
      )}

      <section className="card filter-bar">
        <div className="chips">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip${filter === item.id ? ' is-active' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="field filter-radius">
          <span>טווח מרחק</span>
          <select value={radius} onChange={(event) => setRadius(event.target.value)}>
            {RADIUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      {loading ? (
        <div className="loading-inline">
          <span className="spinner" />
        </div>
      ) : data.garages.length === 0 ? (
        <div className="empty-state card">
          <span className="empty-icon">
            <Icon name="map" size={30} />
          </span>
          <h2>לא נמצאו מוסכים בטווח הזה</h2>
          <p>הרחיבו את טווח המרחק או הציגו את כל המוסכים, כולל רחוקים יותר.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setRadius('all')}>
            הצגת כל המוסכים
          </button>
        </div>
      ) : (
        <div className="garage-grid">
          {data.garages.map((garage) => (
            <article key={garage.id} className="card garage-card">
              <header>
                <h3>{garage.name}</h3>
                <span className={`pill ${garage.distance_km == null ? 'pill-muted' : 'pill-info'}`}>
                  {garage.distance_km == null ? 'מרחק לא ידוע' : `${garage.distance_km} ק״מ`}
                </span>
              </header>

              <p className="garage-meta">
                <Icon name="map" size={14} />
                {garage.city} · {garage.address}
              </p>

              <div className="garage-tags">
                {garage.authorized && <span className="pill pill-ok">מוסך מורשה</span>}
                {garage.subaru && <span className="pill pill-warn">מומחה סובארו</span>}
                <span className="pill pill-muted">דירוג {garage.rating}</span>
              </div>

              <p className="garage-services">{garage.services.join(' · ')}</p>

              <Link
                className="btn btn-small btn-primary"
                to={`/appointments?garage=${encodeURIComponent(garage.name)}`}
              >
                <Icon name="calendar" size={15} />
                קביעת תור
              </Link>
            </article>
          ))}
        </div>
      )}

      <p className="muted">
        רשימת המוסכים היא לדוגמה, לפי אזורים בארץ. לחיבור מוסכים אמיתיים אפשר לחבר בהמשך מקור נתוני
        מוסכים (למשל Google Places).
      </p>
    </div>
  );
}
