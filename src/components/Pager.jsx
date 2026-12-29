import { useI18n } from '../i18n.jsx';
import { useFormatters } from '../format.js';

// Splits a list into pages; a page number past the end (the list got shorter) shows the last page.
export function paginate(items, page, size) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  return { pages, current, start, rows: items.slice(start, start + size) };
}

// The range shown and the previous/next buttons under a staff list; nothing when it fits on one page.
export default function Pager({ view, total, onPage }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const { pages, current, start, rows } = view;
  if (pages === 1) return null;
  return (
    <nav className="pager" aria-label={t('users.pager.label')}>
      <span className="pager-range">
        {t('users.pager.range')
          .replace('{from}', fmt.number(start + 1))
          .replace('{to}', fmt.number(start + rows.length))
          .replace('{total}', fmt.number(total))}
      </span>
      <div className="pager-buttons">
        <button type="button" className="btn-secondary btn-small" onClick={() => onPage(current - 1)} disabled={current === 1}>
          {t('users.pager.previous')}
        </button>
        <span className="pager-page" aria-live="polite">
          {t('users.pager.page').replace('{n}', fmt.number(current)).replace('{total}', fmt.number(pages))}
        </span>
        <button type="button" className="btn-secondary btn-small" onClick={() => onPage(current + 1)} disabled={current === pages}>
          {t('users.pager.next')}
        </button>
      </div>
    </nav>
  );
}
