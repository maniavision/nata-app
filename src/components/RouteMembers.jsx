import { useEffect, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import { supabase } from '../supabase.js';
import { showPhone, useFormatters } from '../format.js';
import DetailsDialog, { Facts } from './DetailsDialog.jsx';

const PILL = { verified: 'pill-teal', rejected: 'pill-coral' };

// The members who saved an alert on one route (staff_route_alert_members), over the routes list.
export default function RouteMembers({ route, demoMembers, onClose }) {
  const { t, lang } = useI18n();
  const fmt = useFormatters(lang);
  const [members, setMembers] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stale = false;
    const load = async () =>
      demoMembers
        ? { data: demoMembers(route) }
        : supabase.rpc('staff_route_alert_members', {
            p_from_city: route.from_city,
            p_from_country: route.from_country,
            p_to_city: route.to_city,
            p_to_country: route.to_country,
          });
    load().then(({ data, error: err }) => {
      if (stale) return;
      if (err) setError(err.code === 'PGRST202' ? 'routes.errors.membersNotInstalled' : 'dashboard.errors.loadFailed');
      else setMembers(data ?? []);
    });
    return () => {
      stale = true;
    };
  }, [route, demoMembers]);

  return (
    <DetailsDialog title={`${route.from_city} → ${route.to_city}`} onClose={onClose}>
      <p className="route-members-intro">
        {fmt.country(route.from_country)} → {fmt.country(route.to_country)}
        {members && ` · ${t(members.length === 1 ? 'routes.savedByOne' : 'routes.savedBy').replace('{n}', fmt.number(members.length))}`}
      </p>
      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}
      {!members && !error && <p className="dash-loading">{t('dashboard.loading')}</p>}
      {members?.length === 0 && <p className="user-details-empty">{t('routes.noMembers')}</p>}
      {members?.length > 0 && (
        <ul className="user-entries">
          {members.map((m) => (
            <li key={m.id}>
              <div className="user-entry-head">
                <h3>{[m.first_name, m.last_name].filter(Boolean).join(' ') || t('users.details.noName')}</h3>
                {m.deleted ? (
                  <span className="pill pill-coral">{t('routes.deletedAccount')}</span>
                ) : (
                  <span className={`pill ${PILL[m.verification_status] ?? 'pill-muted'}`}>{t(`users.status.${m.verification_status}`)}</span>
                )}
              </div>
              <Facts
                rows={[
                  [t('users.columns.phone'), showPhone(m.phone) && <a href={`tel:${showPhone(m.phone)}`}>{showPhone(m.phone)}</a>],
                  [t('users.columns.country'), m.country && fmt.country(m.country)],
                  [t('routes.alertCreated'), fmt.dateTime(m.created_at)],
                  [t('users.details.minWeight'), m.min_weight_kg != null && `${fmt.number(Number(m.min_weight_kg))} kg`],
                  [t('users.details.alertsSent'), m.alerts_sent != null && fmt.number(m.alerts_sent)],
                  [t('users.details.alertsLimit'), m.max_alerts != null && fmt.number(m.max_alerts)],
                ]}
              />
            </li>
          ))}
        </ul>
      )}
    </DetailsDialog>
  );
}
