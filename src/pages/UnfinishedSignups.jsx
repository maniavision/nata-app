import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { phoneDigits, showPhone, useFormatters } from '../format.js';
import StaffPage from '../components/StaffPage.jsx';
import Pager, { paginate } from '../components/Pager.jsx';

const PAGE_SIZE = 15;
const LATE = 26 * 3600000; // the check is daily: older than this, one was missed

// People who asked for a sign-up code in the last 30 days and have no account (public.staff_unfinished_signups,
// filled once a day). Staff only.
export default function UnfinishedSignups({ demoSignups = null }) {
  const { t } = useI18n();
  const [reload, setReload] = useState(0);
  const [fetching, setFetching] = useState(false);
  return (
    <StaffPage
      demo={Boolean(demoSignups)}
      title={t('signups.title')}
      actions={
        <button type="button" className="btn-secondary btn-small" onClick={() => setReload((n) => n + 1)} disabled={fetching}>
          {fetching ? t('dashboard.refreshing') : t('dashboard.refresh')}
        </button>
      }
    >
      <SignupsContent demoSignups={demoSignups} reload={reload} onFetching={setFetching} />
    </StaffPage>
  );
}

function SignupsContent({ demoSignups, reload, onFetching }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [query]);

  const load = useCallback(async () => {
    setError('');
    if (demoSignups) {
      setData(demoSignups());
      return;
    }
    onFetching(true);
    const { data: result, error: err } = await supabase.rpc('staff_unfinished_signups');
    onFetching(false);
    if (err) setError(err.code === 'PGRST202' ? 'signups.errors.notInstalled' : 'dashboard.errors.loadFailed');
    else setData(result);
  }, [demoSignups, onFetching]);

  useEffect(() => {
    load();
  }, [load, reload]);

  const q = query.trim().toLowerCase();
  const qDigits = phoneDigits(q);
  const people = data?.people ?? [];
  const shown = people.filter(
    (p) => !q || p.name?.toLowerCase().includes(q) || (qDigits && p.phone.includes(qDigits)),
  );
  const view = paginate(shown, page, PAGE_SIZE);

  let problem = '';
  if (data?.error) problem = t(data.error === 'no_key' ? 'signups.errors.noKey' : 'signups.errors.bird').replace('{e}', data.error);
  else if (data?.checked_at && Date.now() - new Date(data.checked_at) > LATE) problem = t('signups.errors.late');

  return (
    <>
      <p className="dash-updated">{t('signups.subtitle')}</p>

      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
      {problem && (
        <p className="auth-error" role="alert">
          {problem}
        </p>
      )}
      {!data && !error && <p className="dash-loading">{t('dashboard.loading')}</p>}

      {data && (
        <>
          <div className="filter-bar">
            <label className="filter filter-grow">
              <span>{t('signups.search')}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('signups.searchPlaceholder')} />
            </label>
          </div>
          <p className="period-note">
            {t('signups.count').replace('{n}', fmt.number(shown.length))}
            {' · '}
            {data.checked_at ? t('signups.checked').replace('{d}', fmt.dateTime(data.checked_at)) : t('signups.neverChecked')}
          </p>
          {shown.length ? (
            <section className="dash-card">
              <div className="table-scroll">
                <table className="dash-table static">
                  <thead>
                    <tr>
                      <th>{t('users.columns.phone')}</th>
                      <th>{t('signups.name')}</th>
                      <th>{t('signups.lastCode')}</th>
                      <th>{t('signups.codes')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((p) => (
                      <tr key={p.phone}>
                        <td className="nowrap">
                          <a href={`tel:${showPhone(p.phone)}`}>{showPhone(p.phone)}</a>
                        </td>
                        <td className={p.name ? undefined : 'muted'}>{p.name || '–'}</td>
                        <td>
                          <time dateTime={p.last_at}>{fmt.dateTime(p.last_at)}</time>
                        </td>
                        <td>
                          {p.codes ? (
                            fmt.number(p.codes)
                          ) : (
                            <span className="pill pill-coral">{t('signups.notDelivered')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager view={view} total={shown.length} onPage={setPage} />
            </section>
          ) : (
            <div className="dash-card empty-card">
              <p>{t(people.length ? 'signups.noMatch' : 'signups.empty')}</p>
            </div>
          )}
          <p className="period-note">{t('signups.note')}</p>
        </>
      )}
    </>
  );
}
