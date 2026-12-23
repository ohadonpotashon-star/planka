import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const POINTS = [
  { icon: 'calendar', text: 'קביעת תורים למוסך בקליק — בלי שיחות ובלי בלבול' },
  { icon: 'wrench', text: 'היסטוריית טיפולים מסודרת ששומרת על ערך הרכב במכירה' },
  { icon: 'bell', text: 'תזכורות לביטוח ולטסט לפני שהם פוגים' },
  { icon: 'spark', text: 'טיפים מעשיים לנהג — חורף, טסט, חירום ותחזוקה' },
];

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', referral: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  function switchMode(next) {
    setMode(next);
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await register(form);
      } else {
        await login(form.email, form.password);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <div className="auth-brand">
          <span className="brand-mark brand-mark-lg">
            <Icon name="car" size={26} />
          </span>
          <div>
            <strong>CarLog</strong>
            <small>יומן הרכב החכם</small>
          </div>
        </div>

        <h1>כל מה שקורה עם הרכב שלך — במקום אחד</h1>
        <p className="auth-lead">
          תורים, טיפולים, ביטוח וטסט. בלי פתקים בתא הכפפות ובלי הפתעות בדרך.
        </p>

        <ul className="auth-points">
          {POINTS.map((point) => (
            <li key={point.icon}>
              <span className="auth-point-icon">
                <Icon name={point.icon} size={18} />
              </span>
              {point.text}
            </li>
          ))}
        </ul>

        <p className="auth-note">רכב מתועד נמכר ביותר. מתחילים לתעד מהיום.</p>
      </aside>

      <section className="auth-card-wrap">
        <div className="auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'is-active' : ''}
              onClick={() => switchMode('login')}
            >
              התחברות
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'is-active' : ''}
              onClick={() => switchMode('register')}
            >
              הרשמה
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="field">
                <span>שם מלא</span>
                <input
                  value={form.name}
                  onChange={update('name')}
                  placeholder="לדוגמה: דנה כהן"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            {mode === 'register' && (
              <label className="field">
                <span>קוד חבר (אופציונלי)</span>
                <input
                  value={form.referral}
                  onChange={update('referral')}
                  placeholder="למשל CL1A2B3C"
                  autoComplete="off"
                />
              </label>
            )}

            <label className="field">
              <span>אימייל</span>
              <input
                type="email"
                value={form.email}
                onChange={update('email')}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="field">
              <span>סיסמה</span>
              <input
                type="password"
                value={form.password}
                onChange={update('password')}
                placeholder={mode === 'register' ? 'לפחות 6 תווים' : 'הסיסמה שלך'}
                minLength={6}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
              />
            </label>

            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'רגע…' : mode === 'login' ? 'כניסה לאפליקציה' : 'יצירת חשבון'}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? 'אין לך חשבון?' : 'כבר יש לך חשבון?'}
            <button
              type="button"
              className="link-btn"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'הרשמה בחינם' : 'התחברות'}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
