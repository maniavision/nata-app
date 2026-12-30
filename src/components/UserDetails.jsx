import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { showPhone, useFormatters } from '../format.js';
import DetailsDialog, { Facts } from './DetailsDialog.jsx';

export const TRIP_PILL = { live: 'pill-teal', completed: 'pill-teal', cancelled: 'pill-coral' };
export const PARCEL_PILL = {
  open: 'pill-teal', accepted: 'pill-teal', paid: 'pill-teal', handed_off: 'pill-teal', delivered: 'pill-teal',
  declined: 'pill-coral', cancelled: 'pill-coral',
};
const TABS = ['trips', 'parcels', 'alerts'];

// What the trips and parcels lists know about the member behind a row, as `facts` for UserDetails.
export const memberFacts = (u, t, fmt) => [
  [t('users.columns.phone'), showPhone(u.phone) && <a href={`tel:${showPhone(u.phone)}`}>{showPhone(u.phone)}</a>],
  [t('users.columns.country'), u.country && fmt.country(u.country)],
  [t('users.columns.status'), t('users.status')[u.verification_status] ?? u.verification_status],
  [t('users.columns.createdAt'), u.created_at && fmt.dateTime(u.created_at)],
  [t('trips.account'), u.deleted && t('routes.deletedAccount')],
];

// One member's trips, parcels and alerts (staff_user_activity), over the users list. `facts` are the
// list's own columns, already formatted: [label, content]. `tripId` or
// `parcelId`: the one staff clicked, listed first and marked.
export default function UserDetails({ user, name, facts, tripId, parcelId, demoActivity, demoContact, onClose }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(parcelId ? 'parcels' : 'trips');

  const load = useCallback(async () => {
    setError('');
    if (demoActivity) return { data: demoActivity(user) };
    return supabase.rpc('staff_user_activity', { p_user: user.id });
  }, [demoActivity, user]);

  useEffect(() => {
    let stale = false;
    load().then(({ data: activity, error: err }) => {
      if (stale) return;
      if (err) setError(t(err.code === 'PGRST202' ? 'users.details.notInstalled' : 'dashboard.errors.loadFailed'));
      else setData(activity);
    });
    return () => {
      stale = true;
    };
    // Only a different member needs loading again, not a different language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const d = (key) => t(`users.details.${key}`);
  // A known value's label, or the value itself if the database has one this page doesn't know.
  const label = (group, value) => t(`users.details.${group}`)[value] ?? value;
  const counts = data && {
    trips: data.trip_count,
    parcels: data.parcel_count,
    alerts: data.trip_alert_count + data.parcel_alert_count,
  };
  const clickedFirst = (items, id) => [...items].sort((a, b) => (b.id === id) - (a.id === id));
  const day = (iso) => (iso ? fmt.dayYear(iso) : '');
  const kg = (n) => (n == null ? '' : `${fmt.number(Number(n))} kg`);
  const money = (n, currency) => (n == null || !currency ? '' : fmt.money(Number(n), currency));

  return (
    <DetailsDialog title={name} onClose={onClose}>
      <Facts rows={facts} />

      <EmergencyContact user={user} demoContact={demoContact} />

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="dash-loading">{t('dashboard.loading')}</p>}

      {data && (
        <>
          <div className="user-details-tabs" role="group" aria-label={d('show')}>
            {TABS.map((key) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
                <b>{fmt.number(counts[key])}</b>
                {d(`tabs.${key}`)}
              </button>
            ))}
          </div>

          {tab === 'trips' && (
            <List items={clickedFirst(data.trips, tripId)} total={data.trip_count} empty={d('noTrips')} fmt={fmt} more={d('more')}>
              {(trip) => (
                <Entry
                  key={trip.id}
                  title={<Route from={[trip.from]} to={trip.to} fmt={fmt} />}
                  sub={trip.id === tripId && <span className="user-route">{d('selectedTrip')}</span>}
                  pill={<span className={`pill ${TRIP_PILL[trip.status] ?? 'pill-muted'}`}>{label('tripStatus', trip.status)}</span>}
                  rows={[
                    [d('departure'), day(trip.departure_date)],
                    [d('arrival'), day(trip.arrival_date)],
                    [d('airline'), trip.airline],
                    [d('maxWeight'), kg(trip.max_weight_kg)],
                    [d('pricePerKg'), money(trip.price_per_kg, trip.currency)],
                    [d('accepts'), trip.categories.map((c) => label('category', c)).join(', ')],
                    [d('requests'), fmt.number(trip.requests)],
                    [d('carried'), fmt.number(trip.carried)],
                    [d('created'), fmt.dateTime(trip.created_at)],
                  ]}
                />
              )}
            </List>
          )}

          {tab === 'parcels' && (
            <List items={clickedFirst(data.parcels, parcelId)} total={data.parcel_count} empty={d('noParcels')} fmt={fmt} more={d('more')}>
              {(p) => (
                <Entry
                  key={p.id}
                  title={p.name || p.items.join(', ') || p.description || d('unnamed')}
                  sub={
                    <>
                      <Route from={p.from ?? []} to={p.to} fmt={fmt} or={d('or')} />
                      {p.id === parcelId && <span className="user-route">{d('selectedParcel')}</span>}
                    </>
                  }
                  pill={<span className={`pill ${PARCEL_PILL[p.status] ?? 'pill-muted'}`}>{label('parcelStatus', p.status)}</span>}
                  rows={[
                    [d('contents'), p.items.length > 1 ? p.items.join(', ') : ''],
                    [d('description'), p.description !== p.name ? p.description : ''],
                    [d('type'), p.category && label('category', p.category)],
                    [d('weight'), kg(p.weight_kg)],
                    [d('size'), p.size && label('sizes', p.size)],
                    [d('value'), money(p.declared_value, p.declared_currency)],
                    [d('neededBy'), day(p.needed_by)],
                    [d('traveler'), p.traveler],
                    [d('asked'), p.asked > 1 ? fmt.number(p.asked) : ''],
                    [d('tripDate'), day(p.departure_date)],
                    [d('travelerPrice'), money(p.traveler_price, p.currency)],
                    [d('fee'), money(p.fee, p.currency)],
                    [d('created'), fmt.dateTime(p.created_at)],
                    [d('paid'), p.paid_at && fmt.dateTime(p.paid_at)],
                    [d('pickedUp'), p.picked_up_at && fmt.dateTime(p.picked_up_at)],
                    [d('delivered'), p.delivered_at && fmt.dateTime(p.delivered_at)],
                    [d('cancelled'), p.cancelled_at && fmt.dateTime(p.cancelled_at)],
                  ]}
                />
              )}
            </List>
          )}

          {tab === 'alerts' &&
            [
              ['trip_alerts', 'trip_alert_count', 'tripAlerts', 'noTripAlerts'],
              ['parcel_alerts', 'parcel_alert_count', 'parcelAlerts', 'noParcelAlerts'],
            ].map(([key, count, title, empty]) => (
              <section key={key} className="user-details-section">
                <h3>
                  {d(title)} ({fmt.number(data[count])})
                </h3>
                <List items={data[key]} total={data[count]} empty={d(empty)} fmt={fmt} more={d('more')}>
                  {(a) => (
                    <Entry
                      key={a.id}
                      title={<Route from={[a.from]} to={a.to} fmt={fmt} />}
                      rows={[
                        [d('minWeight'), kg(a.min_weight_kg)],
                        [d('maxWeight'), kg(a.max_weight_kg)],
                        [d('alertsSent'), a.alerts_sent == null ? '' : fmt.number(a.alerts_sent)],
                        [d('alertsLimit'), a.max_alerts == null ? '' : fmt.number(a.max_alerts)],
                        [d('created'), fmt.dateTime(a.created_at)],
                      ]}
                    />
                  )}
                </List>
              </section>
            ))}
        </>
      )}
    </DetailsDialog>
  );
}

// The member's emergency contact (staff_user_emergency_contact). Only loaded when staff ask for it: members are told
// it's for support, when they can't be reached.
function EmergencyContact({ user, demoContact }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const e = (key) => t(`users.details.emergency.${key}`);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [contact, setContact] = useState(undefined); // undefined: not loaded; null: none saved
  const [error, setError] = useState('');

  const toggle = async () => {
    setOpen(!open);
    if (open || loading || contact !== undefined) return;
    setError('');
    setLoading(true);
    const { data, error: err } = demoContact
      ? { data: demoContact(user) }
      : await supabase.rpc('staff_user_emergency_contact', { p_user: user.id });
    setLoading(false);
    if (err) setError(err.code === 'PGRST202' ? 'users.details.emergency.notInstalled' : 'dashboard.errors.loadFailed');
    else setContact(data ?? null);
  };

  return (
    <div className="user-emergency">
      <button type="button" className="user-emergency-toggle" aria-expanded={open} aria-controls="user-emergency" onClick={toggle}>
        {e(open ? 'hide' : 'show')}
      </button>
      <div id="user-emergency" className="user-emergency-panel" aria-live="polite" hidden={!open}>
        {loading && <p>{t('dashboard.loading')}</p>}
        {error && <p className="auth-error">{t(error)}</p>}
        {contact === null && <p>{e('none')}</p>}
        {contact && (
          <>
            <Facts
              rows={[
                [e('name'), contact.full_name],
                [e('phone'), <a href={`tel:${contact.phone}`}>{contact.phone}</a>],
                [e('relationship'), e('relationships')[contact.relationship] ?? contact.relationship],
                [e('updated'), fmt.dateTime(contact.updated_at)],
              ]}
            />
            <p className="user-emergency-note">{e('note')}</p>
          </>
        )}
      </div>
    </div>
  );
}

function List({ items, total, empty, more, fmt, children }) {
  if (!items.length) return <p className="user-details-empty">{empty}</p>;
  return (
    <>
      <ul className="user-entries">{items.map(children)}</ul>
      {total > items.length && (
        <p className="user-details-empty">{more.replace('{n}', fmt.number(items.length)).replace('{total}', fmt.number(total))}</p>
      )}
    </>
  );
}

function Entry({ title, sub, pill, rows }) {
  return (
    <li>
      <div className="user-entry-head">
        <div>
          <h4>{title}</h4>
          {sub}
        </div>
        {pill}
      </div>
      <Facts rows={rows} />
    </li>
  );
}

function Route({ from, to, fmt, or }) {
  const place = (p) => (p ? `${p.city}, ${fmt.country(p.country)}` : '–');
  return (
    <span className="user-route">
      {from.length ? from.map(place).join(` ${or} `) : '–'} → {place(to)}
    </span>
  );
}
