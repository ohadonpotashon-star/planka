import { useRef } from 'react';
import { Icon } from './Icons.jsx';

const MAX_MB = 4;

// Stored photos come back as a file name; a photo picked right now is a data
// URL until it is saved.
export function photoSrc(value) {
  if (!value) return '';
  return value.startsWith('data:') ? value : `/api/uploads/${value}`;
}

export default function PhotoPicker({ value, onChange, label = 'תמונה', hint, camera = false }) {
  const inputRef = useRef(null);

  function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.alert('אפשר להעלות קובץ תמונה בלבד');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      window.alert(`התמונה גדולה מדי — עד ${MAX_MB}MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <div className="photo-field">
      <span className="photo-label">{label}</span>

      {value ? (
        <div className="photo-preview">
          <img src={photoSrc(value)} alt={label} />
          <div className="photo-actions">
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => inputRef.current?.click()}
            >
              <Icon name="camera" size={15} />
              החלפה
            </button>
            <button
              type="button"
              className="btn btn-small btn-danger-ghost"
              onClick={() => onChange('')}
            >
              <Icon name="trash" size={15} />
              הסרה
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="photo-drop" onClick={() => inputRef.current?.click()}>
          <Icon name="camera" size={22} />
          <strong>הוספת תמונה</strong>
          {hint && <span>{hint}</span>}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        hidden
        onChange={handleFile}
      />
    </div>
  );
}
