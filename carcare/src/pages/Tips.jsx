import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../components/Icons.jsx';

export default function Tips() {
  const [data, setData] = useState({ categories: ['הכל'], tips: [] });
  const [category, setCategory] = useState('הכל');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    api
      .get('/tips')
      .then(setData)
      .catch(() => {});
  }, []);

  const visible = useMemo(
    () => (category === 'הכל' ? data.tips : data.tips.filter((tip) => tip.category === category)),
    [data.tips, category],
  );

  return (
    <div className="stack">
      <section className="page-head">
        <div>
          <h1>טיפים לנהג</h1>
          <p className="page-sub">דברים קטנים שעושים הבדל גדול — בכביש, במוסך ובכיס</p>
        </div>
      </section>

      <div className="chips" role="tablist" aria-label="סינון לפי נושא">
        {data.categories.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={category === item}
            className={`chip${category === item ? ' is-active' : ''}`}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="tips-grid">
        {visible.map((tip) => {
          const isOpen = openId === tip.id;
          return (
            <article key={tip.id} className={`card tip-card${isOpen ? ' is-open' : ''}`}>
              <header className="tip-head">
                <span className="tip-icon">
                  <Icon name={tip.icon} size={20} />
                </span>
                <div>
                  <span className="tip-category">{tip.category}</span>
                  <h3>{tip.title}</h3>
                </div>
              </header>

              <p className="tip-summary">{tip.summary}</p>

              {isOpen && (
                <ul className="tip-body">
                  {tip.body.map((line) => (
                    <li key={line.slice(0, 24)}>{line}</li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                className="tip-toggle"
                onClick={() => setOpenId(isOpen ? null : tip.id)}
                aria-expanded={isOpen}
              >
                {isOpen ? 'סגירה' : 'קריאת הטיפ המלא'}
                <Icon name="chevron" size={15} className={isOpen ? 'flip' : ''} />
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
