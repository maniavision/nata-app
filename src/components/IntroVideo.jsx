import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n.jsx';
import StoreButtons from './StoreButtons.jsx';

const SEEN_KEY = 'nata-intro-seen';

// Visitors watch this much of the video before they can skip it.
const SKIP_AFTER = 15;
// If the video stalls or loads slowly, let them skip after this much real time anyway.
const SKIP_FALLBACK_MS = 30000;

// Each language's intro video, with a smaller file for phones and narrow windows.
const VIDEOS = {
  en: { large: '/videos/intro-720.mp4', small: '/videos/intro-480.mp4', poster: '/videos/intro-poster.jpg' },
  fr: { large: '/videos/intro-fr-720.mp4', small: '/videos/intro-fr-480.mp4', poster: '/videos/intro-fr-poster.jpg' },
};

// The visitor hasn't picked a language yet, so the choice speaks both.
const CHOICES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
];

// Shown once per browser session, on the first visit to the home page.
function alreadySeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

function sourceFor(code) {
  const small = typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches;
  const v = VIDEOS[code] ?? VIDEOS.en;
  return { src: small ? v.small : v.large, poster: v.poster };
}

export default function IntroVideo() {
  const { t, setLang } = useI18n();
  const [open, setOpen] = useState(() => !alreadySeen());
  const [closing, setClosing] = useState(false);
  const [choice, setChoice] = useState(null);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [watched, setWatched] = useState(0);
  const [skipUnlocked, setSkipUnlocked] = useState(false);
  const videoRef = useRef(null);
  const skipRef = useRef(null);
  const firstChoiceRef = useRef(null);

  const close = useCallback(() => {
    markSeen();
    videoRef.current?.pause();
    setClosing(true);
    setTimeout(() => setOpen(false), 350);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    // A class on <html> so the header's own body-overflow handling can't undo the lock.
    document.documentElement.classList.add('intro-open');
    const onKey = (e) => {
      if (e.key === 'Escape' && (!choice || skipUnlocked)) close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.classList.remove('intro-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close, choice, skipUnlocked]);

  useEffect(() => {
    if (!open) return;
    (choice ? skipRef : firstChoiceRef).current?.focus({ preventScroll: true });
  }, [open, choice]);

  // The choice is a tap, so the browser lets the video start with sound; if it still refuses,
  // play muted and leave the sound button to the visitor.
  useEffect(() => {
    const v = videoRef.current;
    if (!choice || !v) return undefined;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      // If the browser won't play it at all, don't leave the visitor stuck behind it.
      v.play().catch(() => setSkipUnlocked(true));
    });
    const timer = setTimeout(() => setSkipUnlocked(true), SKIP_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [choice]);

  useEffect(() => {
    if (watched >= SKIP_AFTER) setSkipUnlocked(true);
  }, [watched]);

  if (!open) return null;

  const pick = (code) => {
    setLang(code);
    setChoice(code);
  };

  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) {
      if (v.currentTime < 8) v.currentTime = 0;
      v.play().catch(() => {});
    }
  };

  const video = choice ? sourceFor(choice) : null;

  return (
    <div
      className={`intro-overlay${closing ? ' is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={choice ? t('intro.label') : 'Choose your language or get the app · Choisissez votre langue ou téléchargez l’app'}
    >
      {!choice ? (
        <div className="intro-lang">
          <img src="/images/nata-mark.jpg" alt="" className="intro-lang-mark" />
          <h2>
            Choose your language
            <span>Choisissez votre langue</span>
          </h2>
          <div className="intro-lang-options">
            {CHOICES.map((c, i) => (
              <button
                key={c.code}
                ref={i === 0 ? firstChoiceRef : undefined}
                type="button"
                className="intro-lang-btn"
                lang={c.code}
                onClick={() => pick(c.code)}
              >
                <span className="intro-lang-code" aria-hidden="true">
                  {c.code.toUpperCase()}
                </span>
                {c.label}
              </button>
            ))}
          </div>
          <p className="intro-lang-or">
            <span>Or get the app · Ou téléchargez l’app</span>
          </p>
          <StoreButtons
            className="intro-stores"
            labels={{
              appStore: { small: t('home.cta.appStore.small'), big: t('home.cta.appStore.big') },
              googlePlay: { small: t('home.cta.googlePlay.small'), big: t('home.cta.googlePlay.big') },
            }}
          />
          <button type="button" className="intro-lang-skip" onClick={close}>
            Skip · Passer
          </button>
        </div>
      ) : (
        <div className="intro-frame">
          <video
            ref={videoRef}
            key={video.src}
            className="intro-video"
            src={video.src}
            poster={video.poster}
            playsInline
            preload="auto"
            onEnded={close}
            onError={close}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration) setProgress(v.currentTime / v.duration);
              setWatched((w) => Math.max(w, v.currentTime));
            }}
            onClick={toggleSound}
          />
          <div className="intro-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress})` }} />
          </div>
          <div className="intro-controls">
            <button type="button" className="intro-btn intro-sound" onClick={toggleSound} aria-pressed={!muted}>
              {muted ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5 6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11 5 6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M19 5a10 10 0 0 1 0 14" />
                </svg>
              )}
              <span>{muted ? t('intro.soundOn') : t('intro.soundOff')}</span>
            </button>
            <button
              type="button"
              ref={skipRef}
              className={`intro-btn intro-skip${skipUnlocked ? '' : ' is-waiting'}`}
              onClick={skipUnlocked ? close : undefined}
              aria-disabled={!skipUnlocked}
            >
              <span aria-live="polite">
                {skipUnlocked
                  ? t('intro.skip')
                  : `${t('intro.skipIn')} ${Math.max(1, Math.ceil(SKIP_AFTER - watched))} s`}
              </span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="5 4 15 12 5 20 5 4" />
                <line x1="19" y1="5" x2="19" y2="19" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
