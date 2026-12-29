import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { useFormatters } from '../format.js';
import StaffPage from '../components/StaffPage.jsx';
import UserDetails from '../components/UserDetails.jsx';

const LIMIT = 5000; // the most staff_users returns
const PAGE_SIZE = 15;
const STATUSES = ['verified', 'pending', 'unverified', 'rejected'];
// Phone numbers are stored as digits without the '+'. Searches ignore spaces, dashes, '+' and a leading '00'.
const phoneDigits = (v) => (v ?? '').replace(/\D/g, '');
const phoneQueryDigits = (v) => phoneDigits(v).replace(/^00/, '');
const showPhone = (v) => (phoneDigits(v) ? `+${phoneDigits(v)}` : '');
const PILL = { verified: 'pill-teal', pending: 'pill-muted', rejected: 'pill-coral', unverified: 'pill-muted' };
const PLATFORMS = ['ios', 'android'];
// App status (staff_users.app_status): seen in the last 30 days, seen before that, a push refused since (most likely
// uninstalled), or nothing reported yet.
const APP_STATUSES = ['active', 'inactive', 'uninstalled', 'unknown'];
const APP_PILL = { active: 'pill-teal', inactive: 'pill-muted', uninstalled: 'pill-coral', unknown: 'pill-muted' };
const DATE_KEYS = ['created_at', 'last_seen_at'];
// How the member heard about Nata (asked once after sign-up; skippable).
const SOURCES = ['friend', 'whatsapp', 'facebook', 'instagram', 'tiktok', 'app_store', 'google', 'other'];
// 'skipped': asked but no answer; 'notAsked': signed up before the question existed.
const sourceOf = (u) => u.heard_about ?? (u.heard_about_at ? 'skipped' : 'notAsked');

// Members (nata.profiles, deleted accounts left out), newest first. Staff only.
export default function Users({ demoUsers = null, demoActivity = null, demoContact = null }) {
  const { t } = useI18n();
  const [reload, setReload] = useState(0);
  const [fetching, setFetching] = useState(false);
  return (
    <StaffPage
      demo={Boolean(demoUsers)}
      title={t('users.title')}
      actions={
        <button type="button" className="btn-secondary btn-small" onClick={() => setReload((n) => n + 1)} disabled={fetching}>
          {fetching ? t('dashboard.refreshing') : t('dashboard.refresh')}
        </button>
      }
    >
      <UsersContent demoUsers={demoUsers} demoActivity={demoActivity} demoContact={demoContact} reload={reload} onFetching={setFetching} />
    </StaffPage>
  );
}

function UsersContent({ demoUsers, demoActivity, demoContact, reload, onFetching }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [query, setQuery] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneMode, setPhoneMode] = useState('start');
  const [platform, setPlatform] = useState('');
  const [appStatus, setAppStatus] = useState('');
  const [source, setSource] = useState('');
  const [opened, setOpened] = useState(null); // the member whose details are shown

  const load = useCallback(async () => {
    setError('');
    if (demoUsers) {
      setItems(demoUsers());
      return;
    }
    onFetching(true);
    const { data, error: err } = await supabase.rpc('staff_users', { p_limit: LIMIT });
    onFetching(false);
    if (err) {
      setError(err.code === 'PGRST202' ? t('users.errors.notInstalled') : t('dashboard.errors.loadFailed'));
      return;
    }
    setItems(data ?? []);
  }, [demoUsers, onFetching, t]);

  useEffect(() => {
    load();
  }, [load, reload]);

  const countryName = useCallback((iso) => (iso ? fmt.country(iso) : t('dashboard.countries.notSet')), [fmt, t]);

  const countries = useMemo(
    () =>
      [...new Set((items ?? []).map((u) => u.country ?? ''))]
        .map((iso) => ({ iso, name: countryName(iso) }))
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [items, countryName, lang],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = phoneQueryDigits(phone);
    const phoneMatches = (u) => {
      const n = phoneDigits(u.phone);
      return phoneMode === 'end' ? n.endsWith(digits) : n.startsWith(digits);
    };
    return (items ?? []).filter(
      (u) =>
        (!status || u.verification_status === status) &&
        (!country || (u.country ?? '') === (country === '??' ? '' : country)) &&
        (!q || `${u.first_name ?? ''} ${u.last_name ?? ''}`.toLowerCase().includes(q)) &&
        (!digits || phoneMatches(u)) &&
        (!platform || (u.platform ?? 'unknown') === platform) &&
        (!appStatus || (u.app_status ?? 'unknown') === appStatus) &&
        (!source || sourceOf(u) === source),
    );
  }, [items, status, country, query, phone, phoneMode, platform, appStatus, source]);

  const statusLabel = useCallback((s) => (STATUSES.includes(s) ? t(`users.status.${s}`) : s), [t]);
  const platformLabel = useCallback((p) => (PLATFORMS.includes(p) ? t(`users.platforms.${p}`) : ''), [t]);
  const sourceLabel = useCallback((s) => t(`users.heardAbout.${s}`), [t]);
  const appStatusLabel = useCallback((s) => t(`users.appStatus.${APP_STATUSES.includes(s) ? s : 'unknown'}`), [t]);

  // Newest first until a header is clicked; clicking the sorted column again flips the order.
  const [sort, setSort] = useState({ key: 'created_at', dir: 'desc' });
  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: DATE_KEYS.includes(key) ? 'desc' : 'asc' }));

  const sorted = useMemo(() => {
    const text = {
      first_name: (u) => u.first_name,
      last_name: (u) => u.last_name,
      phone: (u) => phoneDigits(u.phone),
      country: (u) => (u.country ? fmt.country(u.country) : null),
      verification_status: (u) => statusLabel(u.verification_status),
      platform: (u) => platformLabel(u.platform),
      heard_about: (u) => (u.heard_about ? sourceLabel(u.heard_about) : null),
    }[sort.key];
    const sign = sort.dir === 'asc' ? 1 : -1;
    return [...shown].sort((a, b) => {
      if (!text) {
        const x = a[sort.key];
        const y = b[sort.key];
        // Members never seen always go last.
        if (!x || !y) return !x === !y ? 0 : x ? -1 : 1;
        return sign * (new Date(x) - new Date(y));
      }
      const x = text(a);
      const y = text(b);
      // Blank names and countries always go last, whichever way the column is sorted.
      if (!x || !y) return !x === !y ? 0 : x ? -1 : 1;
      return sign * x.localeCompare(y, lang, { sensitivity: 'base' });
    });
  }, [shown, sort, fmt, statusLabel, platformLabel, sourceLabel, lang]);

  // 15 rows a page; any change to the filters, search or sort goes back to page 1.
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status, country, query, phone, phoneMode, platform, appStatus, source, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const pageRows = sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const firstRow = (current - 1) * PAGE_SIZE + 1;
  const lastRow = firstRow + pageRows.length - 1;

  const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || t('users.details.noName');
  const factsOf = (u) => [
    [t('users.columns.phone'), showPhone(u.phone) && <a href={`tel:${showPhone(u.phone)}`}>{showPhone(u.phone)}</a>],
    [t('users.columns.country'), countryName(u.country)],
    [t('users.columns.status'), statusLabel(u.verification_status)],
    [
      t('users.columns.device'),
      [platformLabel(u.platform), u.app_version && t('users.appVersion').replace('{v}', u.app_version)].filter(Boolean).join(' · '),
    ],
    [t('users.columns.lastSeen'), [appStatusLabel(u.app_status), u.last_seen_at && fmt.dateTime(u.last_seen_at)].filter(Boolean).join(' · ')],
    [t('users.columns.heardAbout'), sourceLabel(sourceOf(u)) + (u.heard_about_other ? ` (${u.heard_about_other})` : '')],
    [t('users.columns.createdAt'), fmt.dateTime(u.created_at)],
  ];

  const COLUMNS = [
    ['first_name', 'firstName'],
    ['last_name', 'lastName'],
    ['phone', 'phone'],
    ['country', 'country'],
    ['verification_status', 'status'],
    ['platform', 'device'],
    ['last_seen_at', 'lastSeen'],
    ['heard_about', 'heardAbout'],
    ['created_at', 'createdAt'],
  ];

  return (
    <>
      <p className="dash-updated">{t('users.subtitle')}</p>

      <div className="filter-bar">
        <label className="filter">
          <span>{t('users.filters.status')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('users.filters.allStatuses')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span>{t('users.filters.country')}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">{t('users.filters.allCountries')}</option>
            {countries.map((c) => (
              <option key={c.iso || '??'} value={c.iso || '??'}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span>{t('users.filters.device')}</span>
          <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="">{t('users.filters.allDevices')}</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {platformLabel(p)}
              </option>
            ))}
            <option value="unknown">{t('users.platforms.unknown')}</option>
          </select>
        </label>
        <label className="filter">
          <span>{t('users.filters.app')}</span>
          <select value={appStatus} onChange={(e) => setAppStatus(e.target.value)}>
            <option value="">{t('users.filters.allApp')}</option>
            {APP_STATUSES.map((s) => (
              <option key={s} value={s}>
                {appStatusLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter">
          <span>{t('users.filters.heardAbout')}</span>
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">{t('users.filters.allSources')}</option>
            {[...SOURCES, 'skipped', 'notAsked'].map((s) => (
              <option key={s} value={s}>
                {sourceLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter filter-grow">
          <span>{t('users.filters.search')}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('users.filters.searchPlaceholder')}
          />
        </label>
        <div className="filter filter-phone" role="group" aria-labelledby="phone-search-label">
          <span id="phone-search-label">{t('users.filters.phone')}</span>
          <div className="phone-search">
            <select value={phoneMode} onChange={(e) => setPhoneMode(e.target.value)} aria-label={t('users.filters.phoneMode')}>
              <option value="start">{t('users.filters.phoneStarts')}</option>
              <option value="end">{t('users.filters.phoneEnds')}</option>
            </select>
            <input
              type="search"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={phoneMode === 'end' ? t('users.filters.phoneEndsPlaceholder') : t('users.filters.phoneStartsPlaceholder')}
              aria-label={t('users.filters.phone')}
            />
          </div>
        </div>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {!items && !error && <p className="dash-loading">{t('dashboard.loading')}</p>}

      {items && (
        <>
          <p className="period-note">
            {t('users.count').replace('{n}', fmt.number(shown.length)).replace('{total}', fmt.number(items.length))}
          </p>
          {shown.length ? (
            <section className="dash-card">
              <div className="table-scroll">
                <table className="dash-table users-table">
                  <thead>
                    <tr>
                      {COLUMNS.map(([key, label]) => {
                        const active = sort.key === key;
                        return (
                          <th key={key} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                            <button type="button" className={`sort-btn${active ? ' active' : ''}`} onClick={() => toggleSort(key)}>
                              {t(`users.columns.${label}`)}
                              <span className="sort-arrow" aria-hidden="true">
                                {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((u) => (
                      // The phone link keeps working on its own; the name is a button for keyboards and screen readers.
                      <tr key={u.id} onClick={(e) => !e.target.closest('a') && setOpened(u)}>
                        <td>
                          <button type="button" className="user-open" aria-haspopup="dialog" aria-label={t('users.details.open').replace('{name}', fullName(u))}>
                            {u.first_name || '–'}
                          </button>
                        </td>
                        <td>{u.last_name || '–'}</td>
                        <td className="nowrap">
                          {showPhone(u.phone) ? <a href={`tel:${showPhone(u.phone)}`}>{showPhone(u.phone)}</a> : '–'}
                        </td>
                        <td>{countryName(u.country)}</td>
                        <td>
                          <span className={`pill ${PILL[u.verification_status] ?? 'pill-muted'}`}>
                            {statusLabel(u.verification_status)}
                          </span>
                        </td>
                        <td className="nowrap">
                          {platformLabel(u.platform) || '–'}
                          {u.app_version && <span className="cell-sub">{t('users.appVersion').replace('{v}', u.app_version)}</span>}
                        </td>
                        <td className="nowrap">
                          <span className={`pill ${APP_PILL[u.app_status] ?? 'pill-muted'}`}>{appStatusLabel(u.app_status)}</span>
                          {u.last_seen_at && (
                            <span className="cell-sub">
                              <time dateTime={u.last_seen_at}>{fmt.dateTime(u.last_seen_at)}</time>
                            </span>
                          )}
                        </td>
                        <td className={u.heard_about ? undefined : 'muted'}>
                          {sourceLabel(sourceOf(u))}
                          {u.heard_about_other && <span className="cell-sub">“{u.heard_about_other}”</span>}
                        </td>
                        <td>
                          <time dateTime={u.created_at}>{fmt.dateTime(u.created_at)}</time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {pages > 1 && (
                <nav className="pager" aria-label={t('users.pager.label')}>
                  <span className="pager-range">
                    {t('users.pager.range')
                      .replace('{from}', fmt.number(firstRow))
                      .replace('{to}', fmt.number(lastRow))
                      .replace('{total}', fmt.number(sorted.length))}
                  </span>
                  <div className="pager-buttons">
                    <button type="button" className="btn-secondary btn-small" onClick={() => setPage(current - 1)} disabled={current === 1}>
                      {t('users.pager.previous')}
                    </button>
                    <span className="pager-page" aria-live="polite">
                      {t('users.pager.page').replace('{n}', fmt.number(current)).replace('{total}', fmt.number(pages))}
                    </span>
                    <button type="button" className="btn-secondary btn-small" onClick={() => setPage(current + 1)} disabled={current === pages}>
                      {t('users.pager.next')}
                    </button>
                  </div>
                </nav>
              )}
              {opened && (
                <UserDetails
                  key={opened.id}
                  user={opened}
                  name={fullName(opened)}
                  facts={factsOf(opened)}
                  demoActivity={demoActivity}
                  demoContact={demoContact}
                  onClose={() => setOpened(null)}
                />
              )}
            </section>
          ) : (
            <div className="dash-card empty-card">
              <p>{items.length ? t('users.noMatch') : t('users.empty')}</p>
            </div>
          )}
        </>
      )}
    </>
  );
}
