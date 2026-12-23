import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useVehicles } from '../context/VehiclesContext.jsx';
import { Icon } from './Icons.jsx';
import SosButton from './SosButton.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'לוח בקרה', end: true },
  { to: '/history', label: 'היסטוריית טיפולים' },
  { to: '/appointments', label: 'תורים' },
  { to: '/trips', label: 'נסיעות' },
  { to: '/garages', label: 'מוסכים' },
  { to: '/benefits', label: 'הטבות' },
  { to: '/tips', label: 'טיפים' },
  { to: '/vehicle', label: 'הרכב שלי' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { vehicles, selectedId, setSelectedId } = useVehicles();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">
              <Icon name="car" size={22} />
            </span>
            <span className="brand-text">
              <strong>CarLog</strong>
              <small>יומן הרכב החכם</small>
            </span>
          </NavLink>

          <nav className="nav" aria-label="ניווט ראשי">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-tools">
            {vehicles.length > 0 && (
              <label className="vehicle-picker">
                <Icon name="car" size={16} />
                <select
                  value={selectedId ?? ''}
                  onChange={(event) => setSelectedId(Number(event.target.value))}
                  aria-label="בחירת רכב"
                >
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.nickname}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <span className="avatar" title={user?.name}>
              {user?.name?.trim()?.[0] ?? '?'}
            </span>
            <button type="button" className="icon-btn" onClick={handleLogout} title="יציאה">
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <footer className="footer">
        CarLog · יומן הרכב החכם — היסטוריה מסודרת, תורים בזמן, שקט בכביש
      </footer>

      <SosButton />
    </div>
  );
}
