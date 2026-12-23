import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';

export default function Benefits() {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .get('/benefits')
      .then(setData)
      .catch(() => {});
  }, []);

  async function copyCode() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.referral_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  const discountReady = (data?.discount_percent ?? 0) > 0;

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>הטבות</h1>
          <p className="page-sub">הנחות שמתגלגלות אוטומטית לתור הבא שלכם</p>
        </div>
      </section>

      <div className="benefit-grid">
        <article className="card benefit-card">
          <span className="benefit-icon">
            <Icon name="spark" size={22} />
          </span>
          <h2>10% הנחה על הטיפול השני</h2>
          <p className="muted">
            אחרי הטיפול הראשון שמתועד ב-CarLog, הטיפול הבא מקבל 10% הנחה. ההנחה מופיעה באומדן
            המחיר כשקובעים תור.
          </p>
          <span className={`pill ${discountReady ? 'pill-ok' : 'pill-muted'}`}>
            {discountReady ? 'ההנחה זמינה לכם עכשיו' : 'תיפתח אחרי הטיפול הראשון'}
          </span>
          <p className="benefit-note">
            טיפולים מתועדים: <strong>{data?.services_count ?? 0}</strong>
          </p>
        </article>

        <article className="card benefit-card">
          <span className="benefit-icon accent">
            <Icon name="gift" size={22} />
          </span>
          <h2>חבר מביא חבר</h2>
          <p className="muted">
            שלחו את הקוד לחבר. כשהוא נרשם עם הקוד שלכם — הוא מקבל 10% על הטיפול הראשון ואתם
            מקבלים 10% נוספים על הטיפול הבא.
          </p>

          <div className="referral-box">
            <span className="referral-code">{data?.referral_code ?? '—'}</span>
            <button type="button" className="btn btn-small btn-ghost" onClick={copyCode}>
              <Icon name="copy" size={15} />
              {copied ? 'הועתק' : 'העתקת הקוד'}
            </button>
          </div>

          <p className="benefit-note">
            חברים שהצטרפו: <strong>{data?.friends_joined ?? 0}</strong>
          </p>
        </article>
      </div>

      <section className="card panel info-panel">
        <header className="panel-head">
          <h2>איך זה עובד?</h2>
        </header>
        <ul className="benefit-list">
          <li>כל טיפול שמתועד בהיסטוריה מקדם אתכם להנחה הבאה.</li>
          <li>הקוד האישי שלכם מוזן בטופס ההרשמה של החבר, בשדה "קוד חבר".</li>
          <li>אין צורך בקופונים — ההנחה מחושבת אוטומטית באומדן התור.</li>
        </ul>
      </section>
    </div>
  );
}
