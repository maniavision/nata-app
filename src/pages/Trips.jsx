import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { showPhone, useFormatters } from '../format.js';
import StaffPage from '../components/StaffPage.jsx';
import Pager, { paginate } from '../components/Pager.jsx';
import UserDetails, { TRIP_PILL } from '../components/UserDetails.jsx';

const PAGE_SIZE = 15;
const STATUSES = ['live', 'pending_review', 'past', 'completed', 'cancelled'];

// Every trip members posted (public.staff_trips), latest departure first. Clicking one shows its traveler. Staff only.
export default function Trips({ demoTrips = null, demoActivity = null, demoContact = null }) {
  const { t } = useI18n();
  const [reload, setReload] = useState(0);
  const [fetching, setFetching] = useState(false);
  return (
    <StaffPage
      demo={Boolean(demoTrips)}
      title={t('trips.title')}
      actions={
        <button type="button" className="btn-secondary btn-small" onClick={() => setReload((n) => n + 1)} disabled={fetching}>
          {fetching ? t('dashboard.refreshing') : t('dashboard.refresh')}
        </button>
      }
    >
      <TripsContent demoTrips={demoTrips} demoActivity={demoActivity} demoContact={demoContact} reload={reload} onFetching={setFetching} />
    </StaffPage>
  );
}

function TripsContent({ demoTrips, demoActivity, demoContact, reload, onFetching }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState(null); // the trip whose traveler is shown
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, query]);

  const load = useCallback(async () => {
    setError('');
    if (demoTrips) {
      setData(demoTrips());
      return;
    }
    onFetching(true);
    const { data: result, error: err } = await supabase.rpc('staff_trips');
    onFetching(false);
    if (err) setError(err.code === 'PGRST202' ? 'trips.errors.notInstalled' : 'dashboard.errors.loadFailed');
    else setData(result);
  }, [demoTrips, onFetching]);

  useEffect(() => {
    load();
  }, [load, reload]);

  const nameOf = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || t('users.details.noName');
  const statusLabel = (s) => t('users.details.tripStatus')[s] ?? s;
  const placeText = (p) => (p ? `${p.city} ${fmt.country(p.country)}` : '');

  const q = query.trim().toLowerCase();
  const trips = data?.trips ?? [];
  const shown = trips.filter(
    (trip) =>
      (!status || trip.status === status) &&
      (!q || [nameOf(trip.traveler), placeText(trip.from), placeText(trip.to)].some((v) => v.toLowerCase().includes(q))),
  );
  const view = paginate(shown, page, PAGE_SIZE);

  const factsOf = (u) => [
    [t('users.columns.phone'), showPhone(u.phone) && <a href={`tel:${showPhone(u.phone)}`}>{showPhone(u.phone)}</a>],
    [t('users.columns.country'), u.country && fmt.country(u.country)],
    [t('users.columns.status'), t('users.status')[u.verification_status] ?? u.verification_status],
    [t('users.columns.createdAt'), u.created_at && fmt.dateTime(u.created_at)],
    [t('trips.account'), u.deleted && t('routes.deletedAccount')],
  ];

  const stop = (place, date) => (
    <td>
      {place ? `${place.city}, ${fmt.country(place.country)}` : '–'}
      {date && (
        <span className="cell-sub nowrap">
          <time dateTime={date}>{fmt.dayYear(date)}</time>
        </span>
      )}
    </td>
  );

  return (
    <>
      <p className="dash-updated">{t('trips.subtitle')}</p>

      <div className="filter-bar">
        <label className="filter">
          <span>{t('trips.status')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('trips.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter filter-grow">
          <span>{t('trips.search')}</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('trips.searchPlaceholder')} />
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
            {t('trips.count').replace('{n}', fmt.number(shown.length)).replace('{total}', fmt.number(data.total))}
          </p>
          {shown.length ? (
            <section className="dash-card">
              <div className="table-scroll">
                <table className="dash-table users-table">
                  <thead>
                    <tr>
                      <th>{t('users.details.traveler')}</th>
                      <th>{t('users.details.departure')}</th>
                      <th>{t('users.details.arrival')}</th>
                      <th>{t('trips.status')}</th>
                      <th>{t('users.details.requests')}</th>
                      <th>{t('users.details.created')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.rows.map((trip) => (
                      <tr key={trip.id} onClick={() => setOpened(trip)}>
                        <td>
                          <button
                            type="button"
                            className="user-open"
                            aria-haspopup="dialog"
                            aria-label={t('users.details.open').replace('{name}', nameOf(trip.traveler))}
                          >
                            {nameOf(trip.traveler)}
                          </button>
                        </td>
                        {stop(trip.from, trip.departure_date)}
                        {stop(trip.to, trip.arrival_date)}
                        <td>
                          <span className={`pill ${TRIP_PILL[trip.status] ?? 'pill-muted'}`}>{statusLabel(trip.status)}</span>
                        </td>
                        <td>{fmt.number(trip.requests)}</td>
                        <td>
                          <time dateTime={trip.created_at}>{fmt.dateTime(trip.created_at)}</time>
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
              <p>{t(trips.length ? 'trips.noMatch' : 'trips.empty')}</p>
            </div>
          )}
          {opened && (
            <UserDetails
              key={opened.id}
              user={opened.traveler}
              name={nameOf(opened.traveler)}
              facts={factsOf(opened.traveler)}
              tripId={opened.id}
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
