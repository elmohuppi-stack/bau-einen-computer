/** Datenmodell einer Schaltung. Alles ist reines JSON und damit speicherbar. */

export type NodeKind = 'INPUT' | 'OUTPUT' | 'COMP';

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
  /** Elementarer Baustein, der direkt simuliert wird (nur NAND). */
  primitive?: boolean;
  inputs: string[];
  outputs: string[];
  /** Innere Schaltung (bei selbst gebauten Bausteinen). */
  circuit?: Circuit;
  /** IDs der INPUT-Knoten der inneren Schaltung, in Pin-Reihenfolge. */
  inputNodes?: string[];
  /** IDs der OUTPUT-Knoten der inneren Schaltung, in Pin-Reihenfolge. */
  outputNodes?: string[];
}

export type Library = Record<string, ComponentDef>;

export const emptyCircuit = (): Circuit => ({ nodes: [], wires: [] });

export function cloneCircuit(c: Circuit): Circuit {
  return JSON.parse(JSON.stringify(c)) as Circuit;
}

let idCounter = 0;
export function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}`;
}
