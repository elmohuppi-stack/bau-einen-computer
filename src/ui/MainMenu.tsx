import { t, type Lang } from '../i18n';

interface Props {
  lang: Lang;
  onLang: (lang: Lang) => void;
  done: number;
  total: number;
  /** Titel der ersten ungelösten Aufgabe; fehlt, wenn alle gelöst sind. */
  upNext?: string;
  onPlay: () => void;
  onLevels: () => void;
  onSandbox: () => void;
  onToolbox: () => void;
}

const LANGUAGES: { id: Lang; name: string }[] = [
  { id: 'de', name: 'Deutsch' },
  { id: 'en', name: 'English' },
];

export function MainMenu({ lang, onLang, done, total, upNext, onPlay, onLevels, onSandbox, onToolbox }: Props) {
  return (
    <div className="menu">
      <div className="menu-box">
        <h1>Logic Factory</h1>
        <p className="tagline">
          {t(
            'Vom einzelnen Bit zum eigenen Computer. Vom Schalter zum Programm.',
            'From a single bit to your own computer. From switch to program.',
          )}
        </p>
        {upNext && (
          <button className="primary menu-play" onClick={onPlay}>
            {done ? t('Weiterspielen', 'Continue') : t('Spielen', 'Play')}
            <span className="small">{upNext}</span>
          </button>
        )}
        <button onClick={onLevels}>
          {t('Alle Aufgaben', 'All tasks')}
          <span className="muted small">
            {done} / {total} {t('gelöst', 'solved')}
          </span>
        </button>
        <button onClick={onSandbox}>{t('Freie Werkstatt', 'Free workshop')}</button>
        <button onClick={onToolbox}>{t('Werkzeugkasten', 'Toolbox')}</button>
        <div className="segmented menu-lang" role="group" aria-label={t('Sprache', 'Language')}>
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              lang={l.id}
              className={lang === l.id ? 'active' : ''}
              aria-pressed={lang === l.id}
              onClick={() => onLang(l.id)}
            >
              {l.name}
            </button>
          ))}
        </div>
        <p className="muted small legal-links">
          <a href="../../index.html">← Science &amp; Fun</a> ·{' '}
          <a href="../../datenschutz.html">{t('Datenschutz', 'Privacy (German)')}</a>
        </p>
      </div>
    </div>
  );
}
