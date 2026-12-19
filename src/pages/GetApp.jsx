import { useEffect } from 'react';
import { useI18n } from '../i18n.jsx';
import StoreButtons, { APP_STORE_URL, GOOGLE_PLAY_URL } from '../components/StoreButtons.jsx';

// The store this device should go to: 'ios', 'android', or null (a computer).
// iPads on iPadOS 13+ report a Mac user agent, so a touch "Mac" counts as iOS.
export function storeFor(ua = '', touchPoints = 0) {
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/macintosh/i.test(ua) && touchPoints > 1) return 'ios';
  return null;
}

// /app — the link behind the download QR code. Phones go straight to their store;
// anything else sees both store buttons.
export default function GetApp() {
  const { t } = useI18n();
  const store = typeof navigator === 'undefined' ? null : storeFor(navigator.userAgent, navigator.maxTouchPoints);

  useEffect(() => {
    if (store) window.location.replace(store === 'ios' ? APP_STORE_URL : GOOGLE_PLAY_URL);
  }, [store]);

  return (
    <main className="get-app">
      <h1>{t('getApp.title')}</h1>
      <p>{store ? t('getApp.redirecting') : t('getApp.subtitle')}</p>
      <StoreButtons
        className="get-app-stores"
        labels={{
          appStore: { small: t('home.cta.appStore.small'), big: t('home.cta.appStore.big') },
          googlePlay: { small: t('home.cta.googlePlay.small'), big: t('home.cta.googlePlay.big') },
        }}
      />
      {!store && (
        <figure className="cta-qr get-app-qr">
          <img src="/images/nata-app-qr.svg" alt={t('home.cta.qrAlt')} width="200" height="200" />
          <figcaption>{t('home.cta.qrCaption')}</figcaption>
        </figure>
      )}
    </main>
  );
}
