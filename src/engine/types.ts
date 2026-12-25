/** Datenmodell einer Schaltung. Alles ist reines JSON und damit speicherbar. */

export type NodeKind = 'INPUT' | 'OUTPUT' | 'COMP' | 'CONST';

/** Ein Anschluss mit Name und Breite in Bit (1 = einzelne Leitung, mehr = Bus). */
export interface Port {
  name: string;
  width: number;
}

export const MAX_WIDTH = 16;
export const maskOf = (width: number): number => (1 << Math.min(width, 30)) - 1;
export const bits = (...names: string[]): Port[] => names.map((name) => ({ name, width: 1 }));
export const bus = (name: string, width: number): Port => ({ name, width });

export interface CNode {
  id: string;
  kind: NodeKind;
  /** Komponententyp (nur bei COMP), z. B. "NAND" oder "XOR". */
  type?: string;
  x: number;
  y: number;
  /** Beschriftung von Ein- und Ausgängen. */
  label?: string;
  /** Fest vorgegebene Knoten (Aufgaben-Ein/Ausgänge) können nicht gelöscht werden. */
  fixed?: boolean;
  /** Breite in Bit bei INPUT, OUTPUT und CONST (Standard 1). */
  width?: number;
  /** Wert einer Konstante. */
  value?: number;
  /** Nur Darstellung: Platz (von oben) je Anschluss, wenn der Spieler sie umsortiert hat. */
  pinOrder?: { i?: number[]; o?: number[] };
}

export interface PinRef {
  node: string;
  pin: number;
}

/** Eine Leitung führt immer von einem Ausgang (from) zu einem Eingang (to). */
export interface Wire {
  id: string;
  from: PinRef;
  to: PinRef;
}

export interface Circuit {
  nodes: CNode[];
  wires: Wire[];
}

export interface ComponentDef {
  id: string;
  name: string;
  /** Kurzes Symbol für die Bausteinansicht, z. B. "&" oder "≥1". */
  symbol?: string;
  description?: string;
  /** Elementarer Baustein, der direkt simuliert wird. */
  primitive?: boolean;
  /** Elementarer Baustein mit Zustand (Flip-Flop). */
  sequential?: boolean;
  /** Leihgabe aus einer noch nicht gelösten Aufgabe (siehe levels/loan.ts): nutzbar, aber nicht einsehbar. */
  loaned?: boolean;
  /** Nicht in der Freien Werkstatt anbieten (z. B. geheime Bausteine in Rätselaufgaben). */
  hidden?: boolean;
  /** Anschlussnamen auch bei Bausteinen mit wenigen Anschlüssen anzeigen. */
  labelPins?: boolean;
  inputs: Port[];
  outputs: Port[];
  /** Innere Schaltung (bei selbst gebauten Bausteinen). */
  circuit?: Circuit;
  /** IDs der INPUT-Knoten der inneren Schaltung, in Pin-Reihenfolge. */
  inputNodes?: string[];
  /** IDs der OUTPUT-Knoten der inneren Schaltung, in Pin-Reihenfolge. */
  outputNodes?: string[];
}

export type Library = Record<string, ComponentDef>;

export function cloneCircuit(c: Circuit): Circuit {
  return JSON.parse(JSON.stringify(c)) as Circuit;
}

let idCounter = 0;
export function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}`;
}
