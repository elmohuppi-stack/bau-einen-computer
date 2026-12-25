import { afterEach, describe, expect, it } from 'vitest';
import { PRIMITIVE_DEFS } from './engine/primitives';
import { setLang } from './i18n';
import { CHAPTERS, LEVELS } from './levels/levels';
import { CHAPTERS_EN, LEVELS_EN, TAGS_EN } from './levels/levels.en';
import { withLoans } from './levels/loan';
import { localizeLevel, localizeLib } from './levels/localize';
import { methods } from './levels/methods';
import { runLevel } from './levels/check';

const GERMAN = /[äöüÄÖÜß„]|\b(und|nicht|oder|der|die|das|ein|eine)\b/;

afterEach(() => setLang('de', false));

describe('Englische Fassung', () => {
  it('deckt jede Aufgabe und jedes Kapitel vollständig ab', () => {
    for (const c of CHAPTERS) expect(CHAPTERS_EN[c.id], c.id).toBeDefined();
    for (const l of LEVELS) {
      const en = LEVELS_EN[l.id];
      expect(en, l.id).toBeDefined();
      expect(en.story.length, l.id).toBe(l.story.length);
      if (l.tag) expect(TAGS_EN[l.tag], l.id).toBeDefined();
      expect(!!en.cause, l.id).toBe(!!l.cause);
      expect(!!en.unlocks, l.id).toBe(!!l.unlocks);
      expect(en.prediction?.choices.length, l.id).toBe(l.prediction?.choices.length);
      if (l.spec.type === 'seq') expect(en.notes?.length, l.id).toBe(l.spec.steps.length);
    }
  });

  it('enthält keine deutschen Reste in Aufgaben, Bausteinen und Methoden', () => {
    setLang('en', false);
    const lib = localizeLib({ ...withLoans(), ...PRIMITIVE_DEFS });
    for (const l of LEVELS) {
      const { title, tag, story, goal, hint, principle, cause, prediction, unlocks, produces } = localizeLevel(l);
      const text = JSON.stringify([title, tag, story, goal, hint, principle, cause, prediction, unlocks]);
      expect(text, l.id).not.toMatch(GERMAN);
      expect(produces?.description ?? '', l.id).not.toMatch(GERMAN);
    }
    for (const def of Object.values(lib))
      expect(`${def.name} ${def.symbol} ${def.description}`, def.id).not.toMatch(GERMAN);
    expect(JSON.stringify(methods())).not.toMatch(GERMAN);
  });

  it('prüft in Englisch dieselben Lösungen mit demselben Ergebnis', () => {
    setLang('en', false);
    const lib = localizeLib(withLoans());
    for (const l of LEVELS) expect(runLevel(l.solution, lib, localizeLevel(l)).passed, l.id).toBe(true);
  });
});
