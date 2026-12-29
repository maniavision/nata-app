import { useMemo } from 'react';

// Phone numbers are stored as digits without the '+'.
export const phoneDigits = (v) => (v ?? '').replace(/\D/g, '');
export const showPhone = (v) => (phoneDigits(v) ? `+${phoneDigits(v)}` : '');

// Number, money, date and country formatting for the staff pages, in the site's language.
export function useFormatters(lang) {
  return useMemo(() => {
    const locale = { fr: 'fr-FR', es: 'es-ES' }[lang] ?? 'en-US';
    const number = new Intl.NumberFormat(locale);
    const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    const usdCompact = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
    const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
    // Dates from the server are UTC calendar days/months; format them in UTC so they never shift.
    const monthShort = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
    const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    const monthLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const dayLong = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' });
    const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const dayYear = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
    const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
    const regions = new Intl.DisplayNames([lang], { type: 'region' });
    const toDate = (key) => new Date(`${key.length === 7 ? `${key}-01` : key}T00:00:00Z`);
    return {
      number: (n) => number.format(n),
      usd: (n) => usd.format(n),
      usdCompact: (n) => usdCompact.format(n),
      compact: (n) => compact.format(n),
      percent: (n) => percent.format(n),
      monthShort: (key) => monthShort.format(toDate(key)),
      monthName: (m) => monthName.format(new Date(Date.UTC(2000, m - 1, 1))),
      monthLong: (key) => monthLong.format(toDate(key)),
      dayLong: (key) => dayLong.format(toDate(key)),
      dayMonth: (key) => dayMonth.format(toDate(key)),
      dayYear: (key) => dayYear.format(toDate(key)),
      // An amount in its own currency (GHS 1,516); falls back to "1,516 XYZ" for codes Intl doesn't know.
      money: (n, currency) => {
        try {
          return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
        } catch {
          return `${number.format(n)} ${currency}`;
        }
      },
      dateTime: (iso) => dateTime.format(new Date(iso)),
      country: (iso) => {
        try {
          return regions.of(iso);
        } catch {
          return iso;
        }
      },
    };
  }, [lang]);
}
