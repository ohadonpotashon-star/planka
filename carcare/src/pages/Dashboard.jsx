import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { photoSrc } from '../components/PhotoPicker.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { expiryStatus, formatCurrency, formatDate, formatKm } from '../utils.js';

function ReminderCard({ icon, title, date, status, to, cta }) {
  const tone = status?.tone ?? 'muted';
  return (
    <article className={`card reminder tone-${tone}`}>
      <div className="reminder-icon">
        <Icon name={icon} size={22} />
      </div>
      <div className="reminder-body">
        <h3>{title}</h3>
        <p className="reminder-date">{date ? formatDate(date) : 'לא הוזן תאריך'}</p>
        <span className={`pill pill-${tone}`}>{status?.label ?? 'חסר מידע'}</span>
      </div>
      <Link to={to} className="reminder-cta">
        {cta}
        <Icon name="chevron" size={16} />
      </Link>
    </article>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { selected: vehicle, loading } = useVehicles();
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [tips, setTips] = useState([]);

  useEffect(() => {
    if (!vehicle) {
      setServices([]);
      setAppointments([]);
      return undefined;
    }
    let cancelled = false;
    Promise.all([
      api.get(`/vehicles/${vehicle.id}/services`),
      api.get(`/vehicles/${vehicle.id}/appointments`),
    ])
      .then(([serviceList, appointmentList]) => {
        if (cancelled) return;
        setServices(serviceList);
        setAppointments(appointmentList);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [vehicle]);

  useEffect(() => {
    api
      .get('/tips')
      .then((data) => setTips(data.tips.slice(0, 3)))
      .catch(() => {});
  }, []);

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
          <Icon name="car" size={34} />
        </span>
        <h2>בואו נוסיף את הרכב הראשון</h2>
        <p>
          הזינו את פרטי הרכב ואת תאריכי הביטוח והטסט — ומכאן נתחיל לתעד טיפולים, לקבוע תורים
          ולקבל תזכורות בזמן.
        </p>
        <Link to="/vehicle" className="btn btn-primary">
          <Icon name="plus" size={18} />
          הוספת רכב
        </Link>
      </div>
    );
  }

  const insurance = expiryStatus(vehicle.insurance_expiry);
  const test = expiryStatus(vehicle.test_expiry);
  const nextAppointment =
    appointments
      .filter((appointment) => appointment.status === 'scheduled')
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0] ?? null;
  const totalCost = services.reduce((sum, service) => sum + (Number(service.cost) || 0), 0);
  const lastService = services[0] ?? null;
  const subtitle = [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(' · ');

  return (
    <div className="stack">
      <section className="page-head">
        <div className="vehicle-head">
          {vehicle.photo && (
            <img className="vehicle-photo" src={photoSrc(vehicle.photo)} alt={vehicle.nickname} />
          )}
          <div>
            <h1>שלום, {user?.name?.split(' ')[0]}</h1>
            <p className="page-sub">
              {vehicle.nickname}
              {subtitle ? ` · ${subtitle}` : ''}
              {vehicle.plate ? ` · ${vehicle.plate}` : ''}
            </p>
          </div>
        </div>
        <div className="page-actions">
          <Link to="/history" className="btn btn-primary">
            <Icon name="plus" size={18} />
            רישום טיפול
          </Link>
          <Link to="/appointments" className="btn btn-ghost">
            <Icon name="calendar" size={18} />
            קביעת תור
          </Link>
        </div>
      </section>

      <section className="reminder-grid">
        <ReminderCard
          icon="shield"
          title="ביטוח רכב"
          date={vehicle.insurance_expiry}
          status={insurance}
          to="/vehicle"
          cta="עדכון תאריך"
        />
        <ReminderCard
          icon="clipboard"
          title="טסט שנתי"
          date={vehicle.test_expiry}
          status={test}
          to="/vehicle"
          cta="עדכון תאריך"
        />
        <ReminderCard
          icon="calendar"
          title="התור הבא"
          date={nextAppointment?.date}
          status={
            nextAppointment
              ? { tone: 'info', label: `${nextAppointment.type}${nextAppointment.garage ? ` · ${nextAppointment.garage}` : ''}` }
              : { tone: 'muted', label: 'אין תור קבוע' }
          }
          to="/appointments"
          cta={nextAppointment ? 'לפרטים' : 'קביעת תור'}
        />
      </section>

      <section className="stats">
        <div className="stat">
          <span>טיפולים מתועדים</span>
          <strong>{services.length}</strong>
        </div>
        <div className="stat">
          <span>הוצאות מתועדות</span>
          <strong>{formatCurrency(totalCost)}</strong>
        </div>
        <div className="stat">
          <span>קילומטראז׳ נוכחי</span>
          <strong>{formatKm(vehicle.current_km)}</strong>
        </div>
        <div className="stat">
          <span>טיפול אחרון</span>
          <strong>{lastService ? formatDate(lastService.date) : '—'}</strong>
        </div>
      </section>

      <div className="columns">
        <section className="card panel">
          <header className="panel-head">
            <h2>טיפולים אחרונים</h2>
            <Link to="/history" className="panel-link">
              לכל ההיסטוריה
            </Link>
          </header>

          {services.length === 0 ? (
            <p className="muted">
              עוד לא תועדו טיפולים. כל טיפול שתרשמו — עם תאריך, קילומטראז׳ ועלות — נשמר בהיסטוריה
              שמלווה את הרכב גם ביום המכירה.
            </p>
          ) : (
            <ul className="mini-list">
              {services.slice(0, 4).map((service) => (
                <li key={service.id}>
                  <span className="mini-icon">
                    <Icon name="wrench" size={16} />
                  </span>
                  <div className="mini-body">
                    <strong>{service.type}</strong>
                    <span>
                      {formatDate(service.date)}
                      {service.garage ? ` · ${service.garage}` : ''}
                      {service.km ? ` · ${formatKm(service.km)}` : ''}
                    </span>
                  </div>
                  <span className="mini-cost">{formatCurrency(service.cost)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card panel">
          <header className="panel-head">
            <h2>טיפים לנהג</h2>
            <Link to="/tips" className="panel-link">
              לכל הטיפים
            </Link>
          </header>
          <ul className="mini-list">
            {tips.map((tip) => (
              <li key={tip.id}>
                <span className="mini-icon accent">
                  <Icon name={tip.icon} size={16} />
                </span>
                <div className="mini-body">
                  <strong>{tip.title}</strong>
                  <span>{tip.category}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
