export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.nata.nataapp';
export const APP_STORE_URL = 'https://apps.apple.com/us/app/nata-delivery/id6824326148';

// App Store and Google Play buttons. `labels` gives each store's small and big line.
export default function StoreButtons({ labels, className = '' }) {
  return (
    <div className={`store-buttons ${className}`.trim()}>
      <a href={APP_STORE_URL} className="store-btn" target="_blank" rel="noopener noreferrer">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.4 12.6c0-2.7 2.2-4 2.3-4.1-1.3-1.9-3.3-2.1-4-2.1-1.7-.2-3.3 1-4.2 1-.9 0-2.2-1-3.6-1-1.9 0-3.6 1.1-4.5 2.7-1.9 3.4-.5 8.3 1.4 11 .9 1.3 2 2.8 3.4 2.8 1.4-.1 1.9-.9 3.5-.9s2.1.9 3.6.9c1.5 0 2.4-1.4 3.3-2.7 1-1.5 1.5-3 1.5-3.1-.1 0-2.7-1-2.7-4.5zM13.7 4.6c.8-.9 1.3-2.2 1.1-3.5-1.1 0-2.4.7-3.2 1.7-.7.8-1.3 2.1-1.2 3.4 1.3.1 2.5-.6 3.3-1.6z" />
        </svg>
        <span>
          <small>{labels.appStore.small}</small>
          <b>{labels.appStore.big}</b>
        </span>
      </a>
      <a href={GOOGLE_PLAY_URL} className="store-btn" target="_blank" rel="noopener noreferrer">
        <svg width="20" height="22" viewBox="0 0 24 26" fill="currentColor" aria-hidden="true">
          <path d="M1.2.5C.9.8.7 1.3.7 1.9v22.2c0 .6.2 1.1.5 1.4l12.4-12.5L1.2.5zM17.7 17.1l-4.1-4.1L17.7 9l5 2.8c1.4.8 1.4 2.1 0 2.9l-5 2.4zM16.4 18.4L12.4 14.3 1.9 25.1c.4.4 1.1.4 1.8 0l12.7-6.7zM16.4 7.6L3.7.9C3 .5 2.3.6 1.9 1l10.5 10.6 4-4z" />
        </svg>
        <span>
          <small>{labels.googlePlay.small}</small>
          <b>{labels.googlePlay.big}</b>
        </span>
      </a>
    </div>
  );
}
