import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { useFormatters } from '../format.js';
import StaffPage from '../components/StaffPage.jsx';
import Pager, { paginate } from '../components/Pager.jsx';
import UserDetails, { memberFacts, PARCEL_PILL } from '../components/UserDetails.jsx';

const PAGE_SIZE = 15;
const STATUSES = ['open', 'pending', 'accepted', 'paid', 'handed_off', 'delivered', 'declined', 'expired', 'closed', 'cancelled'];

// Every parcel members posted or sent to a traveler (public.staff_parcels), newest first. Clicking one shows its
// sender. Staff only.
export default function Parcels({ demoParcels = null, demoActivity = null, demoContact = null }) {
  const { t } = useI18n();
  const [reload, setReload] = useState(0);
  const [fetching, setFetching] = useState(false);
  return (
    <StaffPage
      demo={Boolean(demoParcels)}
      title={t('parcels.title')}
      actions={
        <button type="button" className="btn-secondary btn-small" onClick={() => setReload((n) => n + 1)} disabled={fetching}>
          {fetching ? t('dashboard.refreshing') : t('dashboard.refresh')}
        </button>
      }
    >
      <ParcelsContent demoParcels={demoParcels} demoActivity={demoActivity} demoContact={demoContact} reload={reload} onFetching={setFetching} />
    </StaffPage>
  );
}

function ParcelsContent({ demoParcels, demoActivity, demoContact, reload, onFetching }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState(null); // the parcel whose sender is shown
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, kind, query]);

  const load = useCallback(async () => {
    setError('');
    if (demoParcels) {
      setData(demoParcels());
      return;
    }
    onFetching(true);
    const { data: result, error: err } = await supabase.rpc('staff_parcels');
    onFetching(false);
    if (err) setError(err.code === 'PGRST202' ? 'parcels.errors.notInstalled' : 'dashboard.errors.loadFailed');
    else setData(result);
  }, [demoParcels, onFetching]);

  useEffect(() => {
    load();
  }, [load, reload]);

  const nameOf = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || t('users.details.noName');
  const statusLabel = (s) => t('users.details.parcelStatus')[s] ?? s;
  const placeText = (p) => (p ? `${p.city}, ${fmt.country(p.country)}` : '–');
  const fromText = (p) => p.from?.map(placeText).join(` ${t('users.details.or')} `) || '–';
  const parcelName = (p) => p.name || p.items.join(', ') || p.description || t('users.details.unnamed');
  const kindLabel = (p) => t(p.posted ? 'parcels.posted' : 'parcels.sent');

  const q = query.trim().toLowerCase();
  const parcels = data?.parcels ?? [];
  const shown = parcels.filter(
    (p) =>
      (!status || p.status === status) &&
      (!kind || p.posted === (kind === 'posted')) &&
      (!q || [parcelName(p), ...p.items, nameOf(p.sender), fromText(p), placeText(p.to)].some((v) => v.toLowerCase().includes(q))),
  );
  const view = paginate(shown, page, PAGE_SIZE);

  return (
    <>
      <p className="dash-updated">{t('parcels.subtitle')}</p>

      <div className="filter-bar">
        <label className="filter">
          <span>{t('parcels.status')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('parcels.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span>{t('parcels.kind')}</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">{t('parcels.allKinds')}</option>
            <option value="posted">{t('parcels.posted')}</option>
            <option value="sent">{t('parcels.sent')}</option>
          </select>
        </label>
        <label className="filter filter-grow">
          <span>{t('parcels.search')}</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('parcels.searchPlaceholder')} />
        </label>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
      {!data && !error && <p className="dash-loading">{t('dashboard.loading')}</p>}

      {data && (
        <>
          <p className="period-note">
            {t('parcels.count').replace('{n}', fmt.number(shown.length)).replace('{total}', fmt.number(data.total))}
          </p>
          {shown.length ? (
            <section className="dash-card">
              <div className="table-scroll">
                <table className="dash-table users-table">
                  <thead>
                    <tr>
                      <th>{t('parcels.parcel')}</th>
                      <th>{t('parcels.sender')}</th>
                      <th>{t('parcels.from')}</th>
                      <th>{t('parcels.to')}</th>
                      <th>{t('parcels.status')}</th>
                      <th>{t('users.details.created')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((p) => (
                      <tr key={p.id} onClick={() => setOpened(p)}>
                        <td>
                          <button
                            type="button"
                            className="user-open"
                            aria-haspopup="dialog"
                            aria-label={`${parcelName(p)}. ${t('users.details.open').replace('{name}', nameOf(p.sender))}`}
                          >
                            {parcelName(p)}
                          </button>
                          <span className="cell-sub">{kindLabel(p)}</span>
                        </td>
                        <td>{nameOf(p.sender)}</td>
                        <td>
                          {fromText(p)}
                          {p.departure_date && (
                            <span className="cell-sub">{t('parcels.leaves').replace('{d}', fmt.dayYear(p.departure_date))}</span>
                          )}
                        </td>
                        <td>
                          {placeText(p.to)}
                          {p.needed_by && <span className="cell-sub">{t('parcels.neededBy').replace('{d}', fmt.dayYear(p.needed_by))}</span>}
                        </td>
                        <td>
                          <span className={`pill ${PARCEL_PILL[p.status] ?? 'pill-muted'}`}>{statusLabel(p.status)}</span>
                        </td>
                        <td>
                          <time dateTime={p.created_at}>{fmt.dateTime(p.created_at)}</time>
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
              <p>{t(parcels.length ? 'parcels.noMatch' : 'parcels.empty')}</p>
            </div>
          )}
          {opened && (
            <UserDetails
              key={opened.id}
              user={opened.sender}
              name={nameOf(opened.sender)}
              facts={memberFacts(opened.sender, t, fmt)}
              parcelId={opened.id}
              demoActivity={demoActivity}
              demoContact={demoContact}
              onClose={() => setOpened(null)}
            />
          )}
        </>
      )}
    </>
  );
}
