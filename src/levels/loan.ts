import { PRIMITIVE_DEFS } from '../engine/primitives';
import type { Library } from '../engine/types';
import { LEVELS } from './levels';
import { localizeLevel } from './localize';
import { defFromLevel } from './progress';

/**
 * Leihbausteine: Aufgaben dürfen in beliebiger Reihenfolge gelöst werden. Bausteine, die der Spieler
 * noch nicht selbst gebaut hat, werden deshalb aus den Musterlösungen bereitgestellt. Sie landen nie im
 * Spielstand; sobald der Spieler den Baustein selbst baut, ersetzt seine Version die Leihgabe.
 */
const LOANED_DEFS: Library = Object.fromEntries(
  LEVELS.filter((l) => l.produces).map((l) => [l.produces!.id, { ...defFromLevel(l, l.solution), loaned: true }]),
);

/**
 * Vollständige Bibliothek: Leihbausteine < eigene Bausteine < Grundbausteine.
 * Grundbausteine gewinnen immer: Importierte Spielstände können sie nicht überschreiben.
 */
export const withLoans = (own: Library = {}): Library => ({ ...LOANED_DEFS, ...own, ...PRIMITIVE_DEFS });

/** Titel der Aufgabe, in der man den Baustein selbst baut. */
export const levelTitleFor = (componentId: string): string | undefined => {
  const level = LEVELS.find((l) => l.produces?.id === componentId);
  return level && localizeLevel(level).title;
};
