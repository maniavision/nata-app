import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n.jsx';
import Icon from './Icons.jsx';

// The window the staff pages open over a list: closes with its button, Esc or a click outside.
export default function DetailsDialog({ title, onClose, children }) {
  const { t } = useI18n();
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add('details-open');
    return () => document.documentElement.classList.remove('details-open');
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="user-details"
      aria-labelledby="user-details-title"
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
    >
      <div className="user-details-body">
        <header className="user-details-head">
          <h2 id="user-details-title">{title}</h2>
          <button type="button" className="user-details-close" onClick={() => dialogRef.current.close()} aria-label={t('users.details.close')}>
            <Icon name="close" size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

// Labelled values; the blank ones are left out.
export function Facts({ rows }) {
  return (
    <dl className="user-facts">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
