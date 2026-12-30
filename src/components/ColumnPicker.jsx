import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n.jsx';

// Which columns of a staff table are hidden, remembered in this browser. The hidden ones are stored, not the shown
// ones, so a column added later appears by itself.
export function useHiddenColumns(storageKey) {
  const [hidden, setHidden] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const save = (next) => {
    setHidden(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage blocked: the choice lasts until the page is closed.
    }
  };
  return [hidden, save];
}

// The "Columns" menu: a checkbox per column. `columns`: [{ key, label, locked }]; a locked one can't be hidden.
// Closes with its button, Esc or a click outside.
export default function ColumnPicker({ columns, hidden, onChange }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !rootRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isHidden = (c) => !c.locked && hidden.includes(c.key);
  const toggle = (key) => onChange(hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]);
  const shown = columns.filter((c) => !isHidden(c)).length;

  return (
    <div className="column-picker" ref={rootRef}>
      <button
        type="button"
        className="btn-secondary btn-small"
        ref={buttonRef}
        aria-expanded={open}
        aria-controls="column-picker-menu"
        onClick={() => setOpen(!open)}
      >
        {t('users.columnPicker.button').replace('{n}', shown).replace('{total}', columns.length)}
      </button>
      {open && (
        <fieldset id="column-picker-menu" className="column-picker-menu" aria-label={t('users.columnPicker.legend')}>
          {columns.map((c) => (
            <label key={c.key}>
              <input type="checkbox" checked={!isHidden(c)} disabled={c.locked} onChange={() => toggle(c.key)} />
              {c.label}
            </label>
          ))}
          <button type="button" className="link-btn" onClick={() => onChange([])} disabled={shown === columns.length}>
            {t('users.columnPicker.showAll')}
          </button>
        </fieldset>
      )}
    </div>
  );
}
