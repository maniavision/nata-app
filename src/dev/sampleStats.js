// Made-up figures for the dev-only /dashboard/preview route; never shipped in a production build.
// Mirrors the shape of public.dashboard_stats(p_year, p_month).

const pad = (n) => String(n).padStart(2, '0');

// Deterministic "transactions" per UTC day, growing from launch (14 months ago) to today.
function dailyCount(date, launch, now) {
  if (date < launch || date > now) return 0;
  const days = (date - launch) / 86400000;
  const seed = (date.getUTCDate() * 7 + date.getUTCMonth() * 3) % 5;
  return Math.max(0, Math.round(days / 90 + seed - 1));
}

export function sampleStats(year = null, month = null) {
  const now = new Date();
  const launch = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 13, 1));
  const days = [];
  for (let d = new Date(launch); d <= now; d = new Date(d.getTime() + 86400000)) {
    const count = dailyCount(d, launch, now);
    days.push({ date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, count, revenue_usd: count * 3.1 });
  }
  const inPeriod = (key) => (!year || key.startsWith(String(year))) && (!month || key.slice(5, 7) === pad(month));
  const monthsOf = (list) => {
    const map = new Map();
    list.forEach((d) => {
      const k = d.date.slice(0, 7);
      const m = map.get(k) ?? { date: k, count: 0, revenue_usd: 0 };
      m.count += d.count;
      m.revenue_usd += d.revenue_usd;
      map.set(k, m);
    });
    return map;
  };
  const allMonths = monthsOf(days);

  let unit = 'month';
  let points;
  if (month) {
    unit = 'day';
    const len = new Date(Date.UTC(year, month, 0)).getUTCDate();
    points = Array.from({ length: len }, (_, i) => {
      const key = `${year}-${pad(month)}-${pad(i + 1)}`;
      return days.find((d) => d.date === key) ?? { date: key, count: 0, revenue_usd: 0 };
    });
  } else {
    const keys = year
      ? Array.from({ length: 12 }, (_, i) => `${year}-${pad(i + 1)}`)
      : Array.from({ length: 24 }, (_, i) => {
          const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23 + i, 1));
          return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
        });
    points = keys.map((k) => allMonths.get(k) ?? { date: k, count: 0, revenue_usd: 0 });
  }

  const years = {};
  days.forEach((d) => {
    const y = Number(d.date.slice(0, 4));
    years[y] ??= { year: y, count: 0, revenue_usd: 0 };
    years[y].count += d.count;
    years[y].revenue_usd += d.revenue_usd;
  });
  const periodTx = days.filter((d) => inPeriod(d.date));
  const txTotal = periodTx.reduce((s, d) => s + d.count, 0);

  // Users and trips scale with the share of all transactions that fall in the period.
  const share = !year ? 1 : txTotal / Math.max(1, days.reduce((s, d) => s + d.count, 0));
  const scale = (n) => Math.round(n * share);
  const countries = [
    ['NG', 312, 201], ['CG', 228, 140], ['US', 164, 97], ['CI', 121, 66], ['FR', 98, 61], ['CM', 74, 38],
    ['GH', 61, 35], ['GB', 55, 33], ['SN', 47, 21], ['CD', 39, 14], ['CA', 28, 17], ['KE', 21, 9],
    ['BE', 14, 6], ['RW', 9, 4], [null, 9, 0],
  ]
    .map(([country, t, v]) => ({ country: country ?? '??', total: scale(t), verified: scale(v) }))
    .filter((c) => c.total > 0);
  const usersTotal = countries.reduce((s, c) => s + c.total, 0);
  const verified = countries.reduce((s, c) => s + c.verified, 0);

  return {
    generated_at: now.toISOString(),
    period: { year, month },
    years_available: [...new Set([launch.getUTCFullYear(), now.getUTCFullYear()])].sort((a, b) => b - a),
    users_all_time: 1280,
    users: {
      total: usersTotal,
      verified,
      pending: scale(96),
      not_verified: usersTotal - verified - scale(96),
      new_this_month: 142,
    },
    users_by_country: countries,
    trips: { total: scale(418), live: scale(63), completed: scale(297), cancelled: scale(58) },
    transactions: { total: txTotal, revenue_usd: txTotal * 3.1, kept_usd: txTotal * 2.8, refundable_usd: txTotal * 0.3 },
    revenue_by_country: [
      ['NG', 0.31], ['US', 0.22], ['FR', 0.14], ['CG', 0.11], ['GB', 0.08], ['CI', 0.06], ['CM', 0.05], [null, 0.03],
    ].map(([country, part]) => ({
      country: country ?? '??',
      count: Math.round(txTotal * part),
      revenue_usd: Math.round(txTotal * 3.1 * part * 100) / 100,
    })),
    transactions_by_year: Object.values(years),
    transactions_series: { unit, points },
  };
}

export function sampleFeedback() {
  const now = Date.now();
  const at = (h) => new Date(now - h * 3600000).toISOString();
  return [
    { id: '1', first_name: 'Amara', last_name: 'Diallo', source: 'review_traveler', message: 'It would help to see the traveler\'s arrival time, not only the date.', created_at: at(3) },
    { id: '2', first_name: 'Kwame', last_name: 'Mensah', source: 'review_sender', message: 'Let me message the sender before accepting, to ask about the box size.', created_at: at(20) },
    { id: '3', first_name: 'Chloé', last_name: 'Martin', source: 'review_traveler', message: 'Paiement par mobile money très rapide. Ajoutez Wave au Sénégal svp !', created_at: at(46) },
    { id: '4', first_name: 'David', last_name: 'Okafor', source: 'review_traveler', message: 'Great experience. A reminder the day before pickup would be nice.', created_at: at(80) },
    { id: '5', first_name: null, last_name: null, source: 'review_sender', message: 'The handover code screen could be bigger for older recipients.', created_at: at(150) },
  ];
}

export function sampleRoutes() {
  const at = (d) => new Date(Date.now() - d * 86400000).toISOString();
  return [
    ['Lagos', 'NG', 'London', 'GB', 41, 3, 60], ['Paris', 'FR', 'Brazzaville', 'CG', 33, 0, 52],
    ['Accra', 'GH', 'New York', 'US', 27, 2, 48], ['Abidjan', 'CI', 'Paris', 'FR', 22, 1, 45],
    ['Houston', 'US', 'Lagos', 'NG', 19, 0, 40], ['Douala', 'CM', 'Brussels', 'BE', 14, 1, 33],
    ['Dakar', 'SN', 'Paris', 'FR', 11, 0, 29], ['Kinshasa', 'CD', 'Brussels', 'BE', 9, 0, 20],
    ['Nairobi', 'KE', 'London', 'GB', 6, 1, 12], ['Toronto', 'CA', 'Accra', 'GH', 4, 0, 5],
    ...['Lyon', 'Lille', 'Nice', 'Nantes', 'Bordeaux', 'Marseille', 'Toulouse'].map((c, i) => [c, 'FR', 'Dakar', 'SN', i < 3 ? 2 : 1, i % 2, 4]),
  ].map(([fc, fco, tc, tco, members, live, days]) => ({
    from_city: fc, from_country: fco, to_city: tc, to_country: tco, members, live_trips: live, first_saved: at(days),
  }));
}

// Same shape as public.staff_metrics(p_year, p_month); figures are invented.
function sampleMetrics(year = null, month = null) {
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const weeks = Array.from({ length: 12 }, (_, i) => new Date(monday.getTime() - (11 - i) * 7 * 86400000));
  const iso = (d) => d.toISOString().slice(0, 10);
  const scale = year ? (month ? 0.12 : 0.85) : 1;
  const n = (v) => Math.round(v * scale);
  const route = (fc, fco, tc, tco, extra) => ({ from_city: fc, from_country: fco, to_city: tc, to_country: tco, ...extra });
  return {
    generated_at: now.toISOString(),
    period: { year, month },
    health: {
      deliveries_by_week: weeks.map((w, i) => ({ date: iso(w), count: Math.round(8 + i * 2.1 + ((i * 7) % 5)) })),
      refundable_usd: 118.6,
      refundable_count: 37,
      waiting_items: 52,
      waiting_posted: 19,
      under_way: 37,
      unconfirmed: 3,
    },
    funnel: {
      requested: n(620), posted: n(141), multi_sent: n(188), sent_to: n(1015),
      accepted: n(452), paid: n(371), picked_up: n(348), delivered: n(331), open: n(44),
      no_traveler: n(118), unpaid: n(52), cancelled_by_sender: n(31), cancelled_by_traveler: n(12), item_found: n(214),
      median_hours: { to_accept: 6.4, to_pay: 2.1, to_pickup: 31, to_deliver: 52 },
    },
    market: {
      listed: n(203), posted: n(141), requests_listed: n(62), with_offer: n(150), found: n(97),
      hours_to_first_offer: 9.5, offers: n(388), offers_accepted: n(104), offers_declined: n(61),
      offers_withdrawn: n(38), offers_pending: 27, on_market_now: 46, without_offer_now: 14, expired: n(22),
    },
    routes: {
      by_requests: [
        route('Lagos', 'NG', 'London', 'GB', { requests: n(88), waiting: 6, delivered: n(61), live_trips: 6 }),
        route('Paris', 'FR', 'Brazzaville', 'CG', { requests: n(64), waiting: 11, delivered: n(40), live_trips: 0 }),
        route('Accra', 'GH', 'New York', 'US', { requests: n(51), waiting: 3, delivered: n(37), live_trips: 3 }),
        route('Houston', 'US', 'Lagos', 'NG', { requests: n(44), waiting: 9, delivered: n(18), live_trips: 0 }),
        route('Abidjan', 'CI', 'Paris', 'FR', { requests: n(39), waiting: 2, delivered: n(30), live_trips: 2 }),
        route('Douala', 'CM', 'Brussels', 'BE', { requests: n(25), waiting: 1, delivered: n(19), live_trips: 1 }),
      ],
      by_trips: [
        route('London', 'GB', 'Lagos', 'NG', { trips: n(54), requests: n(12) }),
        route('Lagos', 'NG', 'London', 'GB', { trips: n(41), requests: n(88) }),
        route('Paris', 'FR', 'Dakar', 'SN', { trips: n(33), requests: n(4) }),
        route('Accra', 'GH', 'New York', 'US', { trips: n(28), requests: n(51) }),
        route('Brussels', 'BE', 'Kinshasa', 'CD', { trips: n(21), requests: n(9) }),
      ],
      alerts_total: 312,
      alerts_unmatched: 118,
      parcel_alerts_total: 164,
      parcel_alerts_matched: 41,
      active_travelers_30d: 146,
      active_senders_30d: 289,
    },
    payments: {
      fees_paid: n(371),
      fees_usd: n(1150),
      fees_kept_usd: n(1031),
      fees_by_currency: [
        { currency: 'USD', count: n(162), amount: n(549), kept: n(495), refundable: n(54), usd: n(549) },
        { currency: 'XAF', count: n(98), amount: n(193648), kept: n(173890), refundable: n(19758), usd: n(331) },
        { currency: 'NGN', count: n(57), amount: n(214200), kept: n(193800), refundable: n(20400), usd: n(142) },
        { currency: 'EUR', count: n(31), amount: n(98), kept: n(88), refundable: n(10), usd: n(106) },
        { currency: 'GBP', count: n(23), amount: n(70), kept: n(63), refundable: n(7), usd: n(88) },
      ],
      refundable_by_currency: [
        { currency: 'USD', amount: 54.2, count: 16 },
        { currency: 'XAF', amount: 19758, count: 10 },
      ],
      attempts: n(499), failed: n(32), stuck: 3,
      by_method: [
        { method: 'card', provider: 'stripe', attempts: n(240), succeeded: n(226), failed: n(10), pending: n(4) },
        { method: 'mobile_money', provider: 'pawapay', attempts: n(198), succeeded: n(171), failed: n(21), pending: n(6) },
        { method: 'apple_pay', provider: 'stripe', attempts: n(61), succeeded: n(60), failed: n(1), pending: 0 },
      ],
      mobile_money: [
        { country: 'NG', network: 'MTN_MOMO_NGA', provider: 'pawapay', attempts: n(72), succeeded: n(66), failed: n(6) },
        { country: 'CG', network: 'MTN_MOMO_COG', provider: 'pawapay', attempts: n(54), succeeded: n(43), failed: n(10) },
        { country: 'GH', network: 'MTN_MOMO_GHA', provider: 'pawapay', attempts: n(41), succeeded: n(38), failed: n(3) },
        { country: 'KE', network: 'MPESA_KEN', provider: 'pawapay', attempts: n(31), succeeded: n(24), failed: n(2) },
      ],
      refunds: { count: n(12), amount_usd: n(37), failed: 1, waiting: 2 },
    },
    trust: {
      deliveries: n(331), problems: n(6), chat_reports: n(5), reports_open: 3, reports_oldest_open_hours: 62,
      traveler_rating: 4.82, traveler_reviews: n(244), delivered_reviewed: n(244),
      identity: { passed: 412, rejected: 38, waiting: 17, oldest_waiting_hours: 41, median_hours_to_decide: 0.2 },
      tickets: { waiting: 4, oldest_waiting_hours: 19 },
      confirmations: { delivered: n(331), by_sender: n(289), by_traveler_only: n(42) },
      unconfirmed: 3,
    },
    growth: {
      signups_by_week: weeks.map((w, i) => {
        const c = 40 + i * 6 + ((i * 11) % 9);
        return { date: iso(w), count: c, verified: Math.round(c * 0.58), posted_trip: Math.round(c * 0.21), sent_request: Math.round(c * 0.34) };
      }),
      signups: n(1280), signups_verified: n(742), signups_posted_trip: n(270), signups_sent_request: n(431),
      repeat_senders: { with_delivery: 214, repeat_60d: 71, eligible: 150 },
      repeat_travelers: { with_delivery: 133, repeat_60d: 58, eligible: 96 },
    },
  };
}

function sampleFloat() {
  return {
    checked_at: new Date().toISOString(),
    stripe: { mode: 'test', available: [{ currency: 'USD', amount: 2310.4 }], pending: [{ currency: 'USD', amount: 410 }] },
    pawapay: {
      mode: 'sandbox',
      balances: [
        { country: 'NGA', currency: 'NGN', provider: null, amount: 520000 },
        { country: 'COG', currency: 'XAF', provider: null, amount: 260000 },
      ],
    },
  };
}

// Same shape as public.staff_kpis(p_year, p_month); figures are invented.
function sampleKpis() {
  const now = new Date();
  const week = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const weekly = [3, 5, 4, 8, 7, 11, 9, 14, 13, 18, 21, 16];
  const monthly = [0, 0, 0, 0, 0, 2, 9, 18, 26, 41, 63, 38];
  const route = (from_city, from_country, to_city, to_country) => ({ from_city, from_country, to_city, to_country });
  return {
    generated_at: now.toISOString(),
    period: { year: null, month: null },
    management: {
      revenue_usd: 612.4,
      revenue_kept_usd: 548.9,
      revenue_refundable_usd: 63.5,
      connections: 197,
      list_usd: 611.9,
      paid_requests: 197,
      refunded_connections: 6,
      revenue_by_week: weekly.map((n, i) => ({
        date: new Date(week.getTime() - (11 - i) * 7 * 864e5).toISOString().slice(0, 10),
        count: n,
        revenue_usd: Math.round(n * 3.1 * 100) / 100,
      })),
      revenue_by_month: monthly.map((n, i) => ({
        date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1)).toISOString().slice(0, 7),
        count: n,
        revenue_usd: Math.round(n * 3.1 * 100) / 100,
      })),
      revenue_by_currency: [
        { currency: 'EUR', count: 88, amount: 268.4, usd: 289.1 },
        { currency: 'XOF', count: 51, amount: 211600, usd: 351.3 },
        { currency: 'USD', count: 34, amount: 104.2, usd: 104.2 },
        { currency: 'GBP', count: 24, amount: 74.6, usd: 94.5 },
      ],
      revenue_by_corridor: [
        { ...route('Paris', 'FR', 'Abidjan', 'CI'), count: 41, usd: 149.2 },
        { ...route('Paris', 'FR', 'Dakar', 'SN'), count: 33, usd: 120.1 },
        { ...route('London', 'GB', 'Lagos', 'NG'), count: 19, usd: 81.5 },
        { ...route('Abidjan', 'CI', 'Dakar', 'SN'), count: 22, usd: 76.9 },
        { ...route('Brussels', 'BE', 'Kinshasa', 'CD'), count: 12, usd: 44.3 },
      ],
      match: { groups: 412, matched: 268, waiting: 31, posted: 96, via_market: 58, requests: 1060, requests_accepted: 402 },
      corridors: [
        { ...route('Paris', 'FR', 'Abidjan', 'CI'), live_trips: 14, open_requests: 22, alerts: 31, demand: 53 },
        { ...route('Paris', 'FR', 'Dakar', 'SN'), live_trips: 11, open_requests: 9, alerts: 12, demand: 21 },
        { ...route('Washington, D.C.', 'US', 'Accra', 'GH'), live_trips: 0, open_requests: 4, alerts: 9, demand: 13 },
        { ...route('London', 'GB', 'Lagos', 'NG'), live_trips: 6, open_requests: 5, alerts: 4, demand: 9 },
        { ...route('Lyon', 'FR', 'Douala', 'CM'), live_trips: 3, open_requests: 0, alerts: 0, demand: 0 },
      ],
      repeat_senders: { people: 230, repeat: 61, eligible: 74, eligible_repeat: 23 },
      repeat_travelers: { people: 118, repeat: 40, eligible: 39, eligible_repeat: 15 },
      safety: { deliveries: 171, problems: 4, problems_resolved: 3, chat_reports: 7, chat_reports_reviewed: 6 },
    },
    growth: {
      signups: 1240,
      verified: 702,
      posted_trip: 164,
      sent_request: 311,
      active: 431,
      funnel: { requested: 412, accepted: 268, paid: 197, picked_up: 180, delivered: 171, reviewed: 96 },
      alerts: { saved: 210, active: 188, sent: 642, led_to_request: 77, parcel_saved: 120, parcel_active: 164, parcel_sent: 930 },
      by_country: [
        { country: 'FR', signups: 412, verified: 260, active: 170, paying: 81, connections: 96, revenue_usd: 315.2 },
        { country: 'CI', signups: 233, verified: 120, active: 70, paying: 30, connections: 38, revenue_usd: 120.4 },
        { country: 'SN', signups: 188, verified: 101, active: 52, paying: 18, connections: 24, revenue_usd: 71.9 },
        { country: 'GB', signups: 104, verified: 66, active: 39, paying: 17, connections: 24, revenue_usd: 94.5 },
        { country: '??', signups: 52, verified: 3, active: 2, paying: 0, connections: 0, revenue_usd: 0 },
      ],
    },
    operations: {
      identity: {
        median_hours_to_verified: 0.4,
        verified: 702,
        face_checked: 760,
        face_passed: 541,
        face_no_score: 96,
        face_attempts: 1302,
        approved_by_team: 161,
        waiting: 12,
        oldest_waiting_hours: 52,
      },
      support: {
        problems_open: 1,
        problems_oldest_hours: 30,
        problems_first_action_hours: 3.5,
        problems_resolution_hours: 26,
        reports_open: 1,
        reports_oldest_hours: 6,
        reports_review_hours: 4.2,
        id_reviews_open: 12,
        id_reviews_oldest_hours: 52,
        id_reviews_decision_hours: 18,
      },
      payments_by_provider: [
        { provider: 'stripe', attempts: 140, failed: 9, stuck: 0, refunds: 4, refunds_failed: 0, refunds_waiting: 0 },
        { provider: 'pawapay', attempts: 96, failed: 21, stuck: 2, refunds: 2, refunds_failed: 1, refunds_waiting: 1 },
        { provider: 'flutterwave', attempts: 18, failed: 3, stuck: 0, refunds: 0, refunds_failed: 0, refunds_waiting: 0 },
      ],
      handover: { deliveries: 171, with_pickup_photo: 158, with_sender_photo: 22, picked_up: 180, picked_up_with_sender_photo: 41 },
    },
    product: {
      times: { accept_median: 5.2, accept_p90: 31, deliver_median: 20, deliver_p90: 70, end_to_end_median: 140, accepted: 402, delivered: 171 },
      cancellations: {
        item_found: 214,
        total: 58,
        by_stage: [
          { stage: 'pending', sender: 29, traveler: 0, nata: 0, total: 29 },
          { stage: 'accepted', sender: 11, traveler: 6, nata: 0, total: 17 },
          { stage: 'paid', sender: 3, traveler: 7, nata: 0, total: 10 },
          { stage: 'picked_up', sender: 0, traveler: 1, nata: 1, total: 2 },
        ],
      },
      ratings: { count: 182, average: 4.62, under_4: 14, traveler_average: 4.68, traveler_count: 101, sender_average: 4.55, sender_count: 81 },
    },
  };
}

export const sampleMetricsDemo = {
  metrics: sampleMetrics,
  kpis: sampleKpis,
  years: () => {
    const y = new Date().getUTCFullYear();
    return [y, y - 1];
  },
  float: sampleFloat,
};

export function sampleUsers() {
  const at = (d) => new Date(Date.now() - d * 86400000).toISOString();
  return [
    ['Amara', 'Diallo', 'SN', 'verified', 1], ['Kwame', 'Mensah', 'GH', 'pending', 2],
    ['Chloé', 'Martin', 'FR', 'verified', 4], ['David', 'Okafor', 'NG', 'unverified', 6],
    ['Fatou', 'Ndiaye', 'SN', 'rejected', 9], ['Ngozi', 'Eze', 'NG', 'verified', 15],
    ['James', 'Carter', 'GB', 'pending', 21], ['Lucía', 'Gómez', 'ES', 'verified', 30],
    ['Tunde', null, null, 'unverified', 44],
    ...['Aïcha', 'Bisi', 'Yaw', 'Marie', 'Sipho', 'Zainab', 'Pierre', 'Ama', 'Ifeoma', 'Moussa',
      'Grace', 'Kofi', 'Elena', 'Oumar', 'Thandi', 'Femi', 'Awa', 'Noah', 'Esi', 'Ibrahim',
      'Nadia', 'Chidi', 'Léa', 'Musa', 'Adjoa', 'Samuel', 'Khadija', 'Tobi', 'Rose', 'Yusuf'].map((name, i) => [
      name,
      ['Bello', 'Koné', 'Owusu', 'Dubois', 'Dlamini', 'Sow', 'Laurent', 'Asante', 'Nwosu', 'Traoré'][i % 10],
      ['NG', 'GH', 'SN', 'FR', 'ZA', 'CI', 'GB', 'US', 'CM', 'KE'][i % 10],
      ['verified', 'pending', 'verified', 'unverified', 'verified', 'rejected'][i % 6],
      50 + i * 4,
    ]),
  ].map(([first_name, last_name, country, verification_status, d], i) => ({
    id: String(i + 1), first_name, last_name, country, verification_status, created_at: at(d),
    phone: i === 8 ? null : `${['234', '233', '221', '33', '27', '225', '44', '1', '237', '254'][i % 10]}${String(700000000 + i * 1234567).slice(0, 9)}`,
    platform: i % 7 === 6 ? null : i % 2 ? 'android' : 'ios',
    app_version: i % 7 === 6 ? null : ['1.4.0', '1.3.2', '1.4.0'][i % 3],
    last_seen_at: i % 7 === 6 ? null : at([0, 1, 3, 12, 45, 90][i % 6]),
    heard_about: i % 5 === 4 ? null : ['friend', 'whatsapp', 'facebook', 'instagram', 'tiktok', 'app_store', 'google', 'other'][i % 8],
    heard_about_other: i % 5 !== 4 && i % 8 === 7 ? 'Church group in Lagos' : null,
    heard_about_at: i % 10 === 9 ? null : at(1),
    app_status: i % 7 === 6 ? 'unknown' : i % 11 === 5 ? 'uninstalled' : [0, 1, 3, 12, 45, 90][i % 6] > 30 ? 'inactive' : 'active',
  }));
}

// One member's activity, as staff_user_activity returns it. Every third member has none.
export function sampleUserActivity(user) {
  const at = (d) => new Date(Date.now() - d * 86400000).toISOString();
  const on = (d) => at(-d).slice(0, 10);
  const lagos = { city: 'Lagos', country: 'NG' };
  const houston = { city: 'Houston', country: 'US' };
  const accra = { city: 'Accra', country: 'GH' };
  const paris = { city: 'Paris', country: 'FR' };
  const none = { trip_count: 0, parcel_count: 0, trip_alert_count: 0, parcel_alert_count: 0, trips: [], parcels: [], trip_alerts: [], parcel_alerts: [] };
  if (Number(user.id) % 3 === 0) return none;
  const parcel = {
    description: null, category: 'other', size: null, weight_kg: null, items: [], departure_date: null, needed_by: null, asked: 0,
    traveler: null, traveler_price: null, fee: null, currency: 'USD', declared_value: null, declared_currency: null,
    paid_at: null, picked_up_at: null, delivered_at: null, cancelled_at: null,
  };
  return {
    trip_count: 2, parcel_count: 3, trip_alert_count: 2, parcel_alert_count: 1,
    trips: [
      { id: 't1', from: lagos, to: houston, departure_date: on(12), arrival_date: on(13), status: 'live', max_weight_kg: 12, price_per_kg: 9.5, currency: 'USD', airline: 'United Airlines', categories: ['documents', 'apparel'], created_at: at(2), requests: 3, carried: 1 },
      { id: 't2', from: paris, to: accra, departure_date: on(-40), arrival_date: on(-40), status: 'past', max_weight_kg: 5, price_per_kg: null, currency: 'EUR', airline: null, categories: [], created_at: at(55), requests: 0, carried: 0 },
    ],
    parcels: [
      { ...parcel, id: 'p1', name: 'Running shoes', category: 'apparel', size: 'shoebox', weight_kg: 1.2, from: [accra, lagos], to: houston, needed_by: on(20), status: 'open', created_at: at(1) },
      { ...parcel, id: 'p2', name: 'University degree', category: 'documents', size: 'envelope', weight_kg: 0.3, items: ['Degree', 'Transcript'], description: 'Original papers in a yellow envelope', from: [lagos], to: houston, departure_date: on(-10), status: 'delivered', asked: 2, traveler: 'Emeka Obi', traveler_price: 30, fee: 5, declared_value: 50, declared_currency: 'USD', created_at: at(18), paid_at: at(15), picked_up_at: at(11), delivered_at: at(9) },
      { ...parcel, id: 'p3', name: 'Phone', category: 'electronics', weight_kg: 0.5, from: [paris], to: accra, departure_date: on(-60), status: 'cancelled', asked: 1, traveler: 'Ama Asante', created_at: at(70), cancelled_at: at(66) },
    ],
    trip_alerts: [
      { id: 'a1', from: lagos, to: houston, min_weight_kg: 2, max_alerts: 10, alerts_sent: 4, created_at: at(18) },
      { id: 'a2', from: accra, to: paris, min_weight_kg: null, max_alerts: null, alerts_sent: 0, created_at: at(30) },
    ],
    parcel_alerts: [{ id: 'a3', from: lagos, to: houston, max_weight_kg: 12, created_at: at(2) }],
  };
}

// A sample emergency contact; every third member hasn't saved one.
export function sampleUserContact(user) {
  if (Number(user.id) % 3 === 0) return null;
  return { full_name: 'Sample Contact', phone: '+12025550143', relationship: 'relative', updated_at: new Date(Date.now() - 12 * 86400000).toISOString() };
}

// Same shape as public.staff_route_alert_members: as many sample members as the route's count.
export function sampleRouteMembers(route) {
  return sampleUsers()
    .slice(0, route.members)
    .map((u, i) => ({
      ...u, deleted: i === 3, created_at: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
      min_weight_kg: i % 3 ? null : 2.5, max_alerts: i % 2 ? 10 : null, alerts_sent: i % 4,
    }));
}

// Same shape as public.staff_unfinished_signups.
export function sampleSignups() {
  const at = (h) => new Date(Date.now() - h * 3600000).toISOString();
  return {
    checked_at: at(5),
    error: null,
    people: Array.from({ length: 19 }, (_, i) => ({
      phone: String(2348000000000 + i * 7654321),
      name: i % 3 ? null : ['Sample Person', 'Test Sender', 'Demo Traveler'][(i / 3) % 3],
      codes: i % 4 === 3 ? 0 : (i % 3) + 1,
      last_at: at(2 + i * 31),
    })),
  };
}

// Same shape as public.staff_trips. The first two are trips of sampleUserActivity.
export function sampleTrips() {
  const at = (d) => new Date(Date.now() - d * 86400000).toISOString();
  const on = (d) => at(-d).slice(0, 10);
  const places = [['Lagos', 'NG'], ['Houston', 'US'], ['Paris', 'FR'], ['Accra', 'GH'], ['Dakar', 'SN']].map(([city, country]) => ({ city, country }));
  const users = sampleUsers();
  const trips = Array.from({ length: 18 }, (_, i) => ({
    id: `t${i + 1}`,
    from: places[i === 1 ? 2 : i % 5],
    to: places[i === 1 ? 3 : (i + 1) % 5],
    departure_date: on(12 - i * 9),
    arrival_date: on(13 - i * 9),
    status: i === 0 ? 'live' : ['past', 'completed', 'cancelled', 'pending_review'][i % 4],
    created_at: at(2 + i * 9),
    requests: i % 4,
    traveler: { ...users[i], deleted: i === 4 },
  }));
  return { total: trips.length, trips };
}

// Same shape as public.staff_parcels. The first three are parcels of sampleUserActivity.
export function sampleParcels() {
  const at = (d) => new Date(Date.now() - d * 86400000).toISOString();
  const on = (d) => at(-d).slice(0, 10);
  const places = [['Accra', 'GH'], ['Lagos', 'NG'], ['Houston', 'US'], ['Paris', 'FR'], ['Dakar', 'SN']].map(([city, country]) => ({ city, country }));
  const names = ['Running shoes', 'University degree', 'Phone', null, 'Baby clothes', 'Laptop'];
  const statuses = ['open', 'delivered', 'cancelled', 'pending', 'closed', 'handed_off', 'expired'];
  const users = sampleUsers();
  const parcels = Array.from({ length: 19 }, (_, i) => {
    const posted = ['open', 'closed'].includes(statuses[i % 7]);
    return {
      id: `p${i + 1}`, name: names[i % 6], description: null, items: i % 6 === 1 ? ['Degree', 'Transcript'] : [],
      status: statuses[i % 7], posted,
      from: posted ? [places[i % 5], places[(i + 1) % 5]] : [places[i % 5]], to: places[(i + 2) % 5],
      departure_date: posted ? null : on(10 - i * 6), needed_by: posted ? on(20 - i) : null, created_at: at(1 + i * 5),
      sender: { ...users[[0, 1, 3][i] ?? i], deleted: i === 4 },
    };
  });
  return { total: parcels.length, parcels };
}
