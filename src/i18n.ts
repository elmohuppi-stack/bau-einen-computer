/**
 * Zweisprachigkeit: Deutsch ist die Ausgangssprache. Kurze Oberflächentexte stehen als Paar direkt an Ort und
 * Stelle (`t`), die langen Aufgabentexte in `levels/levels.en.ts`. Gewechselt wird nur im Hauptmenü.
 */
export type Lang = 'de' | 'en';

const KEY = 'logic-factory-lang';
let current: Lang = 'de';

export const getLang = (): Lang => current;

export const t = (de: string, en: string): string => (current === 'en' ? en : de);

export function setLang(lang: Lang, remember = true): void {
  current = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.title = t('Logic Factory – Vom Schalter zum Programm', 'Logic Factory – From switch to program');
  }
  if (!remember) return;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Ohne Speicher gilt die Wahl nur bis zum Neuladen.
  }
}

/** Beim Start: die gemerkte Wahl, sonst die Sprache des Browsers. */
export function initLang(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    // Kein Speicher: Browsersprache.
  }
  const browser = typeof navigator !== 'undefined' && navigator.language?.startsWith('de') ? 'de' : 'en';
  setLang(stored === 'de' || stored === 'en' ? stored : browser, false);
}

/** Anzeigename eines Anschlusses. Die Kennung selbst bleibt gleich, damit Spielstände passen. */
const PORT_EN: Record<string, string> = { alt: 'old', neu: 'next', auf: 'open', strom: 'power', spule: 'coil' };
export const portLabel = (name: string): string => (current === 'en' ? (PORT_EN[name] ?? name) : name);
