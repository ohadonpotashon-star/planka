import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { useTripTracker } from '../context/TripTrackerContext.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { formatDate, formatKm } from '../utils.js';

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function Trips() {
  const { selected: vehicle, loading } = useVehicles();
  const { status, km, seconds, savedCount, enabled, setTracking, retry } = useTripTracker();
  const [trips, setTrips] = useState([]);

  useEffect(() => {
    if (!vehicle) {
      setTrips([]);
      return undefined;
    }
    let cancelled = false;
    api
      .get(`/vehicles/${vehicle.id}/trips`)
      .then((list) => {
        if (!cancelled) setTrips(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [vehicle, savedCount]);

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
          <Icon name="map" size={30} />
        </span>
        <h2>צריך קודם להוסיף רכב</h2>
        <p>מעקב הנסיעות משויך לרכב מסוים. הוסיפו רכב כדי להתחיל לספור קילומטרים.</p>
        <Link className="btn btn-primary" to="/vehicle">
          הוספת רכב
        </Link>
      </div>
    );
  }

  const totalKm = trips.reduce((sum, trip) => sum + (Number(trip.distance_km) || 0), 0);

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>נסיעות</h1>
          <p className="page-sub">
            {vehicle.nickname} · {trips.length} נסיעות מתועדות · {Math.round(totalKm * 10) / 10} ק״מ
          </p>
        </div>
      </section>

      <section className="card trip-card">
        {status === 'driving' ? (
          <>
            <div className="trip-live">
              <div>
                <strong>{km} ק״מ</strong>
                <span>בנסיעה הנוכחית</span>
              </div>
              <div>
                <strong>{formatDuration(seconds)}</strong>
                <span>זמן נסיעה</span>
              </div>
            </div>
            <p className="muted">
              המעקב מזהה תנועה לבד. כשהרכב יעמוד במקום כ־3 דקות הנסיעה תישמר אוטומטית.
            </p>
          </>
        ) : status === 'waiting' ? (
          <>
            <h2 className="section-title">מעקב אוטומטי פעיל</h2>
            <p className="muted">
              אין צורך ללחוץ על כלום — ברגע שהרכב יתחיל לנוע הקילומטרים ייספרו מעצמם, והנסיעה
              תישמר בסיומה.
            </p>
          </>
        ) : status === 'blocked' ? (
          <>
            <h2 className="section-title">צריך אישור מיקום</h2>
            <p className="muted">
              כדי לספור קילומטרים אוטומטית האפליקציה צריכה גישה למיקום. אשרו את ההרשאה בדפדפן
              ונסו שוב.
            </p>
            <div className="form-actions">
              <button type="button" className="btn btn-primary" onClick={retry}>
                <Icon name="map" size={18} />
                ניסיון חוזר
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="section-title">המעקב מופסק</h2>
            <p className="muted">אפשר להפעיל מחדש את ספירת הקילומטרים האוטומטית.</p>
            <div className="form-actions">
              <button type="button" className="btn btn-primary" onClick={() => setTracking(true)}>
                <Icon name="map" size={18} />
                הפעלת מעקב אוטומטי
              </button>
            </div>
          </>
        )}

        {enabled && status !== 'off' && (
          <button type="button" className="link-btn" onClick={() => setTracking(false)}>
            הפסקת המעקב האוטומטי
          </button>
        )}
      </section>

      <section className="card panel">
        <header className="panel-head">
          <h2>נסיעות אחרונות</h2>
          <span className="muted">{formatKm(vehicle.current_km)}</span>
        </header>

        {trips.length === 0 ? (
          <p className="muted">
            עוד לא תועדו נסיעות. ברגע שהמעקב יזהה תנועה, הנסיעה תופיע כאן — בלי שתצטרכו לעשות דבר.
          </p>
        ) : (
          <ul className="trip-list">
            {trips.map((trip) => (
              <li key={trip.id}>
                <span className="mini-icon">
                  <Icon name="map" size={16} />
                </span>
                <div className="mini-body">
                  <strong>{formatDate(trip.ended_at.slice(0, 10))}</strong>
                  <span>
                    {new Date(trip.started_at).toLocaleTimeString('he-IL', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {' – '}
                    {new Date(trip.ended_at).toLocaleTimeString('he-IL', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <span className="mini-cost">{trip.distance_km} ק״מ</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="muted">
        המעקב פועל כל עוד האפליקציה פתוחה בדפדפן. ספירת קילומטרים ברקע, כשהמסך כבוי, דורשת אפליקציית
        מובייל.
      </p>
    </div>
  );
}
