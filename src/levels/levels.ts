import type { SeqStep, Spec } from '../engine/validate';
import { bits, bus, type Circuit, type Port } from '../engine/types';
import { buildSolution } from './builder';

export interface Prediction {
  question: string;
  choices: string[];
  /** Index der richtigen Antwort. */
  correct: number;
  explain: string;
}

export interface Level {
  id: string;
  chapter: string;
  title: string;
  /** Kleines Etikett auf der Aufgabenkarte, z. B. "Reparatur". */
  tag?: string;
  /** Methode aus dem Werkzeugkasten, die hier geübt wird. */
  method?: string;
  /** Ursache des Fehlers bei Reparaturaufgaben, zum Vergleichen nach dem Lösen. */
  cause?: string;
  /** Zusatzaufgabe: nur ein Etikett, denn alle Aufgaben sind jederzeit offen. */
  optional?: boolean;
  /** Einführungstext (Absätze). */
  story: string[];
  goal: string;
  inputs: Port[];
  outputs: Port[];
  /** Wie die Aufgabe geprüft wird (reine Daten). */
  spec: Spec;
  /** Bausteine, die in dieser Aufgabe zur Verfügung stehen. "CONST" steht für die Konstante. */
  palette: string[];
  /** Nach dem Lösen wird die Schaltung als neuer Baustein gespeichert. */
  produces?: {
    id: string;
    name: string;
    symbol?: string;
    description: string;
    /** Anschlüsse des Bausteins, falls sie anders heißen oder anders sortiert sind als die Eingänge der Aufgabe. */
    pins?: { name: string; from: string }[];
  };
  /** Baustein, den eine eigenständige Lösung ersetzt, wenn sie sparsamer ist (Optimierungsaufgaben). */
  improves?: string;
  /** Nach dem Lösen wird ein fertiger Grundbaustein vorgestellt, den der Spieler gerade selbst nachgebaut hat. */
  unlocks?: { name: string; text: string };
  /** Startschaltung, wenn die Aufgabe nicht bei null beginnt (Reparaturaufgaben). */
  start?: Circuit;
  /** Höchstzahl an NAND-Gattern (Optimierungsaufgaben). */
  maxNand?: number;
  /** Höchstzahl an NAND-Stufen bis zum Ausgang (Tiefe). */
  maxDepth?: number;
  /** Tiefe nach dem Bestehen anzeigen, auch ohne Grenze. */
  showDepth?: boolean;
  /** Höchstzahl einzelner Bausteine auf der obersten Ebene. */
  maxParts?: Record<string, number>;
  /** Zahlen zu Beginn mit Vorzeichen anzeigen (Zweierkomplement). */
  signed?: boolean;
  /** Freiwillige Frage vor dem Bauen; aufgelöst wird sie nach dem Lösen. */
  prediction?: Prediction;
  /** Die Soll-Spalten der Wahrheitstabelle verstecken (Rätselaufgaben). */
  hideExpected?: boolean;
  /** Bausteine, die in dieser Aufgabe nicht verwendet werden dürfen (z. B. MYSTERY im Rätsel). */
  forbid?: string[];
  /** Hilfestufe 2: Hinweis auf die richtige Verbindung. */
  hint: string;
  /** Hilfestufe 3: das zugrunde liegende Prinzip. */
  principle: string;
  /** Hilfestufe 4: Lösungsvorschlag. */
  solution: Circuit;
}

export interface Chapter {
  id: string;
  title: string;
  subtitle: string;
  /** Noch nicht umgesetzte Kapitel werden als Ausblick angezeigt. */
  comingSoon?: boolean;
}

export const CHAPTERS: Chapter[] = [
  { id: 'signals', title: 'Schalter und Strom', subtitle: 'Bits, Relais und das erste Gatter' },
  { id: 'gates', title: 'Logikgatter', subtitle: 'Aus NAND wird alles' },
  { id: 'binary', title: 'Binärzahlen', subtitle: 'Wie aus Bits Zahlen werden' },
  { id: 'arith', title: 'Arithmetik', subtitle: 'Der Computer lernt rechnen' },
  { id: 'alu', title: 'Multiplexer und ALU', subtitle: 'Steuersignale und Rechenwerk' },
  { id: 'seq', title: 'Gedächtnis', subtitle: 'Latch, Flip-Flop, Takt und Register' },
  { id: 'mem', title: 'Speicher und Adressierung', subtitle: 'RAM selbst gebaut', comingSoon: true },
  { id: 'cpu', title: 'CPU und Steuerwerk', subtitle: 'Fetch – Decode – Execute', comingSoon: true },
  { id: 'asm', title: 'Maschinencode und Assembler', subtitle: 'Programme für die eigene CPU', comingSoon: true },
  { id: 'lang', title: 'Hochsprache und Compiler', subtitle: 'Vom Text zum Maschinencode', comingSoon: true },
  { id: 'final', title: 'Endprojekt', subtitle: 'Dein eigenes Programm auf deinem Computer', comingSoon: true },
];

const io2 = { inputs: bits('a', 'b'), outputs: bits('out') };
const ioLamp2 = { inputs: bits('a', 'b'), outputs: bits('L') };

const ADD4_IO = { inputs: [bus('a', 4), bus('b', 4), ...bits('cin')], outputs: [bus('s', 4), ...bits('cout')] };

/** 4-Bit-Addierer aus vier Volladdierern. Mit flawed=true enthält er zwei Verdrahtungsfehler (Reparaturaufgabe). */
function add4Circuit(flawed: boolean): Circuit {
  return buildSolution(ADD4_IO, (b) => {
    const sa = b.add('SPLIT:4:1', 160, 110);
    const sb = b.add('SPLIT:4:1', 160, 290);
    const fa = [0, 1, 2, 3].map((i) => b.add('FA', 300 + i * 70, 30 + i * 105));
    const m = b.add('MERGE:4:1', 540, 150);
    b.wire('in:a', 0, sa, 0);
    b.wire('in:b', 0, sb, 0);
    fa.forEach((f, i) => {
      b.wire(sa, i, f, 0);
      b.wire(sb, i, f, 1);
      if (i === 0) b.wire('in:cin', 0, f, 2);
      else if (!(flawed && i === 2)) b.wire(fa[i - 1], 1, f, 2); // Fehler 1: Übertrag in Stelle 2 fehlt
      const mergePin = flawed && i === 2 ? 3 : flawed && i === 3 ? 2 : i; // Fehler 2: Summenbits 2 und 3 vertauscht
      b.wire(f, 0, m, mergePin);
    });
    b.wire(m, 0, 'out:s', 0);
    b.wire(fa[3], 1, 'out:cout', 0);
  });
}

/**
 * Startschaltung einer Reparaturaufgabe. Die Leitungen bekommen eigene IDs: Sonst sähe eine Reparatur, die nur etwas
 * entfernt, wie die geladene Musterlösung aus.
 */
function brokenCircuit(circuit: Circuit): Circuit {
  return { ...circuit, wires: circuit.wires.map((w) => ({ ...w, id: `start-${w.id}` })) };
}

/** „a an und b aus“ aus Schließer und Öffner. Mit flawed=true sind die beiden Spulenleitungen vertauscht. */
function cellarCircuit(flawed: boolean): Circuit {
  return buildSolution(ioLamp2, (b) => {
    const v = b.add('VCC', 130, 100);
    const r1 = b.add('RELAY', 290, 120);
    const r2 = b.add('RELAY_NC', 470, 120);
    b.wire(v, 0, r1, 0);
    b.wire(flawed ? 'in:b' : 'in:a', 0, r1, 1);
    b.wire(r1, 0, r2, 0);
    b.wire(flawed ? 'in:a' : 'in:b', 0, r2, 1);
    b.wire(r2, 0, 'out:L', 0);
  });
}

/** Zwei Klingelknöpfe parallel. Mit flawed=true bekommt das zweite Relais keinen Strom. */
function bellCircuit(flawed: boolean): Circuit {
  return buildSolution(ioLamp2, (b) => {
    const v = b.add('VCC', 130, 230);
    const r1 = b.add('RELAY', 300, 150);
    const r2 = b.add('RELAY', 300, 310);
    const j = b.add('JOIN', 480, 230);
    b.wire(v, 0, r1, 0);
    if (!flawed) b.wire(v, 0, r2, 0);
    b.wire('in:a', 0, r1, 1);
    b.wire('in:b', 0, r2, 1);
    b.wire(r1, 0, j, 0);
    b.wire(r2, 0, j, 1);
    b.wire(j, 0, 'out:L', 0);
  });
}

const VOTE_IO = { inputs: bits('a', 'b', 'c'), outputs: bits('out') };

/** Mehrheit aus drei Stimmen. Mit flawed=true steht an einer Stelle OR statt AND. */
function voteCircuit(flawed: boolean): Circuit {
  return buildSolution(VOTE_IO, (b) => {
    const ab = b.add('AND', 250, 90);
    const ac = b.add(flawed ? 'OR' : 'AND', 250, 220);
    const bc = b.add('AND', 250, 350);
    const o1 = b.add('OR', 400, 150);
    const o2 = b.add('OR', 540, 250);
    [
      [ab, 'in:a', 'in:b'],
      [ac, 'in:a', 'in:c'],
      [bc, 'in:b', 'in:c'],
    ].forEach(([gate, x, y]) => {
      b.wire(x, 0, gate, 0);
      b.wire(y, 0, gate, 1);
    });
    b.wire(ab, 0, o1, 0);
    b.wire(ac, 0, o1, 1);
    b.wire(o1, 0, o2, 0);
    b.wire(bc, 0, o2, 1);
    b.wire(o2, 0, 'out:out', 0);
  });
}

const LOCK_IO = { inputs: [bus('n', 4)], outputs: bits('auf') };

/** Schloss für die 6 (0110). Mit flawed=true hängt ein NOT am falschen Bit, und es öffnet bei 5. */
function lock6Circuit(flawed: boolean): Circuit {
  return buildSolution(LOCK_IO, (b) => {
    const sp = b.add('SPLIT:4:1', 130, 200);
    const nLow = b.add('NOT', 290, 90);
    const nHigh = b.add('NOT', 290, 350);
    const a1 = b.add('AND', 430, 130);
    const a2 = b.add('AND', 430, 290);
    const a3 = b.add('AND', 560, 210);
    const [inverted, direct] = flawed ? [1, 0] : [0, 1];
    b.wire('in:n', 0, sp, 0);
    b.wire(sp, inverted, nLow, 0);
    b.wire(nLow, 0, a1, 0);
    b.wire(sp, direct, a1, 1);
    b.wire(sp, 2, a2, 0);
    b.wire(sp, 3, nHigh, 0);
    b.wire(nHigh, 0, a2, 1);
    b.wire(a1, 0, a3, 0);
    b.wire(a2, 0, a3, 1);
    b.wire(a3, 0, 'out:auf', 0);
  });
}

const ALU_IO = { inputs: [bus('x', 4), bus('y', 4), bus('op', 2)], outputs: [bus('out', 4), ...bits('zr')] };
const ALU_RESULT = '(op == 0 ? (x + y) & 15 : (op == 1 ? (x - y) & 15 : (op == 2 ? (x & y) : (x | y))))';
const ALU_SPEC: Spec = { type: 'expr', outputs: { out: ALU_RESULT, zr: `${ALU_RESULT} == 0` } };

/** Die ALU. Mit flawed=true: falsches Steuerbit an der Logik und Null-Erkennung vor der Weiche. */
function alu4Circuit(flawed: boolean): Circuit {
  return buildSolution(ALU_IO, (b) => {
    const sp = b.add('SPLIT:2:1', 210, 390);
    const ar = b.add('ADDSUB4', 300, 60);
    const lg = b.add('LOGIC4', 300, 240);
    const mux = b.add('MUX4', 480, 160);
    const z = b.add('ZERO4', 530, 380);
    b.wire('in:op', 0, sp, 0);
    b.wire('in:x', 0, ar, 0);
    b.wire('in:y', 0, ar, 1);
    b.wire(sp, 0, ar, 2);
    b.wire('in:x', 0, lg, 0);
    b.wire('in:y', 0, lg, 1);
    b.wire(sp, flawed ? 1 : 0, lg, 2);
    b.wire(sp, 1, mux, 0);
    b.wire(ar, 0, mux, 1);
    b.wire(lg, 0, mux, 2);
    b.wire(mux, 0, 'out:out', 0);
    b.wire(flawed ? ar : mux, 0, z, 0);
    b.wire(z, 0, 'out:zr', 0);
  });
}

/** Ein Schritt eines Testablaufs: erst Eingänge setzen, dann wahlweise ein Takt, dann prüfen. */
const step = (note: string, set: Record<string, number>, expect: Record<string, number>, clock?: boolean): SeqStep => ({
  note,
  set,
  expect,
  clock,
});

const LATCH_IO = { inputs: bits('s', 'r'), outputs: bits('q') };
const BIT_IO = { inputs: bits('d', 'we', 'clk'), outputs: bits('q') };
const REG_IO = { inputs: [bus('d', 4), ...bits('we', 'clk')], outputs: [bus('q', 4)] };
const COUNT_IO = { inputs: bits('reset', 'clk'), outputs: [bus('n', 4)] };

const COUNT_SPEC: Spec = {
  type: 'seq',
  steps: [
    step('erster Takt', {}, { n: 1 }, true),
    step('zweiter Takt', {}, { n: 2 }, true),
    step('dritter Takt', {}, { n: 3 }, true),
    step('reset an, noch kein Takt', { reset: 1 }, { n: 3 }),
    step('Takt mit reset', {}, { n: 0 }, true),
    step('reset bleibt an', {}, { n: 0 }, true),
    step('wieder zählen', { reset: 0 }, { n: 1 }, true),
    step('und weiter', {}, { n: 2 }, true),
  ],
};

/** Zähler aus Register, Addierer und Weiche. Mit flawed=true fehlt die +1 und die Weiche ist vertauscht. */
function counterCircuit(flawed: boolean): Circuit {
  return buildSolution(COUNT_IO, (b) => {
    const one = b.const(1, 1, 200, 120);
    const zero = b.const(0, 4, 330, 370);
    const add = b.add('ADD4', 260, 190);
    const mux = b.add('MUX4', 420, 250);
    const reg = b.add('REG4', 540, 120);
    b.wire(reg, 0, add, 0);
    if (!flawed) b.wire(one, 0, add, 2);
    b.wire('in:reset', 0, mux, 0);
    b.wire(add, 0, mux, flawed ? 2 : 1);
    b.wire(zero, 0, mux, flawed ? 1 : 2);
    b.wire(mux, 0, reg, 0);
    b.wire(one, 0, reg, 1);
    b.wire('in:clk', 0, reg, 2);
    b.wire(reg, 0, 'out:n', 0);
  });
}

export const LEVELS: Level[] = [
  // ---------------------------------------------------------------- Schalter und Strom
  {
    id: 'light',
    chapter: 'signals',
    title: 'Licht an!',
    story: [
      'Willkommen in der Logic Factory. Hier baust du Schritt für Schritt einen echten Computer – und fängst mit dem Einfachsten an: einem Schalter und einer Lampe.',
      'Ein Computer kennt nur zwei Zustände: Strom fließt (1) oder Strom fließt nicht (0). So ein Zustand heißt Bit.',
      'Links siehst du einen Schalter A, rechts eine Lampe L. Ziehe eine Leitung vom Punkt rechts am Schalter zum Punkt links an der Lampe. Klicke danach auf den Schalter, um ihn umzulegen.',
    ],
    goal: 'Die Lampe L soll genau dann leuchten, wenn der Schalter A eingeschaltet ist.',
    inputs: bits('A'),
    outputs: bits('L'),
    spec: { type: 'expr', outputs: { L: 'A' } },
    palette: [],
    hint: 'Ziehe mit gedrückter Maustaste vom Punkt rechts am Schalter A zum Punkt links an der Lampe L.',
    principle:
      'Eine Leitung überträgt ein Signal unverändert: Liegt am Anfang eine 1 an, liegt auch am Ende eine 1 an.',
    solution: buildSolution({ inputs: bits('A'), outputs: bits('L') }, (b) => b.wire('in:A', 0, 'out:L', 0)),
  },
  {
    id: 'series',
    chapter: 'signals',
    title: 'Zwei Schalter hintereinander',
    story: [
      'Jetzt gibt es eine Spannungsquelle (+), die immer Strom liefert, und ein Relais. Ein Relais ist ein Schalter, den ein Signal bedient statt einer Hand: Bekommt seine Spule Strom, schließt es den Weg von „strom“ nach „out“.',
      'Die Schalter a und b steuern je ein Relais. Der Strom von der Quelle muss durch beide Relais, bis er die Lampe erreicht.',
      'Überlege vorher: Wann leuchtet die Lampe? Probiere dann alle vier Schalterstellungen aus.',
    ],
    goal: 'Die Lampe L soll nur leuchten, wenn a und b eingeschaltet sind.',
    ...ioLamp2,
    spec: { type: 'expr', outputs: { L: 'a & b' } },
    palette: ['VCC', 'RELAY'],
    hint: 'Verfolge den Strom von der Quelle zur Lampe: An welchen zwei Stellen darf ihn ein Schalter aufhalten? Eine Spule schaltet nur, sie liefert der Lampe keinen Strom.',
    principle:
      'Bei einer Reihenschaltung muss der Strom durch alle Schalter. Fällt einer aus, ist der Weg unterbrochen. Das ist die Logik UND (AND).',
    solution: buildSolution(ioLamp2, (b) => {
      const v = b.add('VCC', 130, 100);
      const r1 = b.add('RELAY', 290, 120);
      const r2 = b.add('RELAY', 470, 120);
      b.wire(v, 0, r1, 0);
      b.wire('in:a', 0, r1, 1);
      b.wire(r1, 0, r2, 0);
      b.wire('in:b', 0, r2, 1);
      b.wire(r2, 0, 'out:L', 0);
    }),
  },
  {
    id: 'parallel',
    chapter: 'signals',
    title: 'Zwei Wege zur Lampe',
    story: [
      'Dieses Mal bekommt jeder Schalter einen eigenen Weg von der Quelle zur Lampe. Wo sich die Wege treffen, brauchst du eine Zusammenführung: Dort kommt Strom an, wenn er auf mindestens einer Leitung ankommt.',
      'Ein Ausgang darf mit mehreren Eingängen verbunden werden. Die Quelle kann also beide Relais versorgen.',
    ],
    goal: 'Die Lampe L soll leuchten, wenn a oder b (oder beide) eingeschaltet sind.',
    ...ioLamp2,
    spec: { type: 'expr', outputs: { L: 'a | b' } },
    palette: ['VCC', 'RELAY', 'JOIN'],
    hint: 'Baue zuerst einen Weg, der nur auf a hört, dann einen zweiten, der nur auf b hört. Wo treffen sich beide?',
    principle: 'Bei einer Parallelschaltung reicht ein offener Weg. Das ist die Logik ODER (OR).',
    solution: buildSolution(ioLamp2, (b) => {
      const v = b.add('VCC', 130, 230);
      const r1 = b.add('RELAY', 300, 150);
      const r2 = b.add('RELAY', 300, 310);
      const j = b.add('JOIN', 480, 230);
      b.wire(v, 0, r1, 0);
      b.wire(v, 0, r2, 0);
      b.wire('in:a', 0, r1, 1);
      b.wire('in:b', 0, r2, 1);
      b.wire(r1, 0, j, 0);
      b.wire(r2, 0, j, 1);
      b.wire(j, 0, 'out:L', 0);
    }),
  },
  {
    id: 'inverter',
    chapter: 'signals',
    title: 'Der Öffner',
    story: [
      'Es gibt auch den umgekehrten Relais-Typ: den Öffner. Er lässt den Strom durch, solange seine Spule KEINEN Strom bekommt – und sperrt, sobald sie welchen bekommt.',
      'Damit kannst du ein Signal umkehren, ein „Gegenteil“ bauen.',
    ],
    goal: 'Die Lampe soll leuchten, wenn der Schalter aus ist, und aus sein, wenn der Schalter an ist.',
    inputs: bits('in'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: '~in' } },
    palette: ['VCC', 'RELAY_NC'],
    hint: 'Was soll passieren, solange der Schalter aus ist? Welcher Anschluss des Öffners entscheidet, ob Strom durchkommt?',
    principle: 'Ein Öffner kehrt ein Signal um. Aus 1 wird 0 und aus 0 wird 1. Das ist die Logik NICHT (NOT).',
    solution: buildSolution({ inputs: bits('in'), outputs: bits('out') }, (b) => {
      const v = b.add('VCC', 130, 180);
      const r = b.add('RELAY_NC', 330, 220);
      b.wire(v, 0, r, 0);
      b.wire('in:in', 0, r, 1);
      b.wire(r, 0, 'out:out', 0);
    }),
  },
  {
    id: 'nand',
    chapter: 'signals',
    title: 'Das NAND-Gatter',
    story: [
      'Jetzt kombinierst du, was du kannst. Ein NAND-Gatter („Nicht-Und“) ist das Gegenteil von UND: Die Lampe leuchtet immer, außer wenn beide Schalter an sind.',
      'Dunkel ist es also nur in einem einzigen Fall. Welche Relais lassen in allen anderen Fällen mindestens einen Weg offen?',
      'Das NAND ist ein besonderer Baustein: Aus ihm kann man alle anderen Gatter bauen. Wenn du es aus Relais gebaut hast, bekommst du es als fertigen Baustein und baust ab jetzt alles andere daraus.',
    ],
    goal: 'Die Lampe soll leuchten, außer wenn beide Schalter a und b eingeschaltet sind.',
    ...io2,
    spec: { type: 'expr', outputs: { out: '~(a & b)' } },
    prediction: {
      question:
        'Beide Schalter sind an. Wie viele Öffner lassen dann noch Strom durch, wenn an jedem Schalter einer hängt?',
      choices: ['beide', 'einer', 'keiner'],
      correct: 2,
      explain: 'Ein Öffner sperrt, sobald seine Spule Strom bekommt. Sind beide Schalter an, sperren beide.',
    },
    palette: ['VCC', 'RELAY', 'RELAY_NC', 'JOIN'],
    unlocks: {
      name: 'NAND',
      text: 'Ab jetzt steht dir das NAND als fertiger Baustein zur Verfügung. Doppelklicke später darauf, um sein Relais-Innenleben zu sehen.',
    },
    hint: 'Ein Öffner an a lässt Strom durch, solange a aus ist. Was brauchst du noch, damit auch „b ist aus“ allein genügt?',
    principle: 'NAND = NICHT(a UND b) = (NICHT a) ODER (NICHT b). Zwei parallele Öffner bauen genau das.',
    solution: buildSolution(io2, (b) => {
      const v = b.add('VCC', 130, 230);
      const r1 = b.add('RELAY_NC', 300, 150);
      const r2 = b.add('RELAY_NC', 300, 310);
      const j = b.add('JOIN', 480, 230);
      b.wire(v, 0, r1, 0);
      b.wire(v, 0, r2, 0);
      b.wire('in:a', 0, r1, 1);
      b.wire('in:b', 0, r2, 1);
      b.wire(r1, 0, j, 0);
      b.wire(r2, 0, j, 1);
      b.wire(j, 0, 'out:out', 0);
    }),
  },
  {
    id: 'repair-cellar',
    method: 'debug',
    cause: 'Die beiden Spulenleitungen waren vertauscht: a steuerte den Öffner und b den Schließer.',
    chapter: 'signals',
    title: 'Das Kellerlicht',
    tag: 'Reparatur',
    story: [
      'Im Keller soll die Lampe nur brennen, wenn der Lichtschalter a an und die Kellertür b zu ist, also b = 0.',
      'Jemand hat die Schaltung verdrahtet, aber sie brennt in der falschen Situation. Die Bauteile stimmen.',
      'Probiere alle vier Stellungen aus, bevor du etwas änderst. Schreibe auf, wann die Lampe brennt und wann sie brennen sollte.',
    ],
    goal: 'L soll genau dann leuchten, wenn a = 1 und b = 0 ist.',
    ...ioLamp2,
    spec: { type: 'expr', outputs: { L: 'a & ~b' } },
    start: brokenCircuit(cellarCircuit(true)),
    palette: ['VCC', 'RELAY', 'RELAY_NC'],
    hint: 'Welche Spule soll den Strom durchlassen, wenn sie Strom bekommt, und welche, wenn sie keinen bekommt? Verfolge von jedem Schalter aus, bei welchem Relais seine Leitung ankommt.',
    principle:
      'Fehlersuche beginnt mit Beobachten: Vergleiche Fall für Fall, was passiert und was passieren soll. Sind die Bauteile richtig und das Verhalten spiegelverkehrt, sind oft zwei Leitungen vertauscht.',
    solution: cellarCircuit(false),
  },
  {
    id: 'repair-bell',
    method: 'debug',
    cause: 'Dem zweiten Relais fehlte die Leitung von der Spannungsquelle. Sein Eingang war offen und damit immer 0.',
    chapter: 'signals',
    title: 'Die stumme Klingel',
    tag: 'Reparatur',
    story: [
      'Ein Haus hat zwei Klingelknöpfe: a vorne und b hinten. Jeder soll die Klingel L auslösen.',
      'Vorne klingelt es, hinten bleibt alles still. Finde die Stelle, an der das Signal hängen bleibt. Die Signalansicht oben hilft dir dabei.',
    ],
    goal: 'L soll leuchten, wenn a oder b (oder beide) gedrückt sind.',
    ...ioLamp2,
    spec: { type: 'expr', outputs: { L: 'a | b' } },
    start: brokenCircuit(bellCircuit(true)),
    palette: ['VCC', 'RELAY', 'JOIN'],
    hint: 'Drücke nur b und folge dem Weg rückwärts von der Lampe aus. Bei welchem Bauteil kommt nichts an, obwohl etwas ankommen müsste?',
    principle:
      'Einen Fehler findet man, indem man dem Signal folgt, bis es nicht mehr stimmt. Ein offener Eingang ist immer 0: Die Spule schaltet zwar, aber ohne Strom gibt es nichts durchzulassen.',
    solution: bellCircuit(false),
  },

  // ---------------------------------------------------------------- Logikgatter
  {
    id: 'not',
    chapter: 'gates',
    title: 'NOT – der Umkehrer',
    story: [
      'Dein erstes Gatter aus dem fertigen NAND: NOT kehrt ein Signal um. Aus 0 wird 1, aus 1 wird 0.',
      'Ein NAND hat zwei Eingänge, du hast aber nur ein Signal. Was machst du mit dem zweiten Eingang? Ein Ausgang darf mit mehreren Eingängen verbunden werden.',
      'Wenn deine Schaltung alle Tests besteht, wird sie zu einem neuen Baustein „NOT“ in deiner Bibliothek.',
    ],
    goal: 'out soll immer das Gegenteil von in sein.',
    inputs: bits('in'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: '~in' } },
    palette: ['NAND'],
    produces: { id: 'NOT', name: 'NOT', symbol: '1', description: 'Kehrt das Signal um.' },
    hint: 'Ein NAND liefert nur dann 0, wenn beide Eingänge 1 sind. Was kommt heraus, wenn beide Eingänge immer gleich sind?',
    principle: 'Sind beide Eingänge eines NAND gleich, gilt: NAND(x, x) = NICHT(x UND x) = NICHT x.',
    solution: buildSolution({ inputs: bits('in'), outputs: bits('out') }, (b) => {
      const g = b.add('NAND', 330, 250);
      b.wire('in:in', 0, g, 0);
      b.wire('in:in', 0, g, 1);
      b.wire(g, 0, 'out:out', 0);
    }),
  },
  {
    id: 'and',
    chapter: 'gates',
    title: 'AND – beide müssen',
    story: [
      'AND („Und“) liefert nur dann 1, wenn beide Eingänge 1 sind. Das kennst du schon von der Reihenschaltung.',
      'Du hast jetzt dein eigenes NOT in der Bauteilleiste. Doppelklicke auf einen eingebauten Baustein, um hineinzuschauen.',
    ],
    goal: 'out = 1 genau dann, wenn a = 1 und b = 1.',
    ...io2,
    spec: { type: 'expr', outputs: { out: 'a & b' } },
    palette: ['NAND', 'NOT'],
    produces: { id: 'AND', name: 'AND', symbol: '&', description: 'Liefert 1, wenn beide Eingänge 1 sind.' },
    hint: 'NAND ist „Nicht-Und“. Was passiert, wenn du das Ergebnis eines NAND noch einmal umkehrst?',
    principle: 'Doppelte Verneinung hebt sich auf: NICHT(NICHT(a UND b)) = a UND b.',
    solution: buildSolution(io2, (b) => {
      const g = b.add('NAND', 240, 240);
      const n = b.add('NOT', 450, 250);
      b.wire('in:a', 0, g, 0);
      b.wire('in:b', 0, g, 1);
      b.wire(g, 0, n, 0);
      b.wire(n, 0, 'out:out', 0);
    }),
  },
  {
    id: 'or',
    method: 'transform',
    chapter: 'gates',
    title: 'OR – einer reicht',
    story: [
      'OR („Oder“) liefert 1, sobald mindestens einer der Eingänge 1 ist. Das kennst du von der Parallelschaltung.',
      'Das ist kniffliger. Schau dir die Wahrheitstabelle des NAND an und vergleiche sie mit der von OR.',
    ],
    goal: 'out = 1, wenn a = 1 oder b = 1 (oder beide).',
    ...io2,
    spec: { type: 'expr', outputs: { out: 'a | b' } },
    palette: ['NAND', 'NOT', 'AND'],
    produces: { id: 'OR', name: 'OR', symbol: '≥1', description: 'Liefert 1, wenn mindestens ein Eingang 1 ist.' },
    hint: 'Ein NAND liefert 1, sobald mindestens ein Eingang 0 ist. OR soll 1 liefern, sobald mindestens ein Eingang 1 ist. Was muss vorher mit a und b passieren?',
    principle:
      'De Morgan: a ODER b = NICHT(NICHT a UND NICHT b). Ein NAND mit umgekehrten Eingängen ist also ein OR. Beim NAND aus zwei Öffnern kam (NICHT a) ODER (NICHT b) heraus. Kehrst du a und b vorher um, heben sich die Umkehrungen auf und a ODER b bleibt übrig.',
    solution: buildSolution(io2, (b) => {
      const na = b.add('NOT', 230, 190);
      const nb = b.add('NOT', 230, 300);
      const g = b.add('NAND', 450, 240);
      b.wire('in:a', 0, na, 0);
      b.wire('in:b', 0, nb, 0);
      b.wire(na, 0, g, 0);
      b.wire(nb, 0, g, 1);
      b.wire(g, 0, 'out:out', 0);
    }),
  },
  {
    id: 'compare',
    chapter: 'gates',
    title: 'Ein Feld daneben',
    tag: 'Methode',
    method: 'compare',
    story: [
      'Eine Alarmanlage soll nur dann Alarm geben, wenn die Tür offen ist (a = 1) und kein Schlüssel steckt (b = 0). Die Lampe out zeigt „alles in Ordnung“: Sie ist nur beim Alarm aus.',
      'Jemand hat einfach ein OR eingebaut. Das ist fast richtig. Prüfe es und vergleiche die beiden 2×2-Tafeln Soll und Ist: In welchen Feldern unterscheiden sie sich?',
    ],
    goal: 'out soll nur bei a = 1 und b = 0 aus sein, sonst an.',
    ...io2,
    spec: { type: 'expr', outputs: { out: '(~a | b) & 1' } },
    start: brokenCircuit(
      buildSolution(io2, (b) => {
        const o = b.add('OR', 400, 240);
        b.wire('in:a', 0, o, 0);
        b.wire('in:b', 0, o, 1);
        b.wire(o, 0, 'out:out', 0);
      }),
    ),
    palette: ['NOT', 'AND', 'OR'],
    hint: 'Ein OR hat seine einzige 0 bei a = 0 und b = 0. Wo soll die 0 stattdessen stehen? Welcher Eingang muss dafür umgekehrt werden?',
    principle:
      'Wer zwei Tafeln Feld für Feld vergleicht, sieht, was fehlt. Ein umgekehrter Eingang spiegelt die Tafel: Aus der 0 oben links wird eine 0 unten links.',
    solution: buildSolution(io2, (b) => {
      const n = b.add('NOT', 220, 170);
      const o = b.add('OR', 400, 240);
      b.wire('in:a', 0, n, 0);
      b.wire(n, 0, o, 0);
      b.wire('in:b', 0, o, 1);
      b.wire(o, 0, 'out:out', 0);
    }),
  },
  {
    id: 'xor',
    chapter: 'gates',
    title: 'XOR – entweder oder',
    story: [
      'XOR („exklusives Oder“) liefert 1, wenn die Eingänge verschieden sind – also genau einer von beiden 1 ist.',
      'XOR wird gleich wichtig: Es ist das Herz der Addition.',
    ],
    goal: 'out = 1 genau dann, wenn a und b unterschiedlich sind.',
    ...io2,
    spec: { type: 'expr', outputs: { out: 'a ^ b' } },
    prediction: {
      question: 'Du schließt beide Eingänge eines XOR an denselben Schalter an. Was kommt heraus?',
      choices: ['immer 0', 'immer 1', 'dasselbe wie der Schalter'],
      correct: 0,
      explain: 'Beide Eingänge sind dann immer gleich, und XOR liefert nur bei Unterschieden eine 1.',
    },
    palette: ['NAND', 'NOT', 'AND', 'OR'],
    produces: { id: 'XOR', name: 'XOR', symbol: '=1', description: 'Liefert 1, wenn die Eingänge verschieden sind.' },
    hint: 'Sage es in Worten: „Mindestens einer ist 1, aber nicht beide.“ Für jede Hälfte dieses Satzes hast du schon ein Gatter.',
    principle: 'a XOR b = (a ODER b) UND NICHT(a UND b).',
    solution: buildSolution(io2, (b) => {
      const o = b.add('OR', 250, 170);
      const n = b.add('NAND', 250, 310);
      const g = b.add('AND', 460, 240);
      b.wire('in:a', 0, o, 0);
      b.wire('in:b', 0, o, 1);
      b.wire('in:a', 0, n, 0);
      b.wire('in:b', 0, n, 1);
      b.wire(o, 0, g, 0);
      b.wire(n, 0, g, 1);
      b.wire(g, 0, 'out:out', 0);
    }),
  },
  {
    id: 'rows',
    chapter: 'gates',
    title: 'Zeile für Zeile',
    tag: 'Methode',
    method: 'rows',
    story: [
      'Diese Tabelle gehört zu keinem Gatter, das du kennst. Raten hilft nicht weiter. Es gibt aber ein Verfahren, das immer funktioniert.',
      'Suche in der Soll-Spalte jede Zeile mit einer 1. Baue für jede einen eigenen Melder, der genau bei dieser Zeile anspricht. Dann verbinde die Melder.',
    ],
    goal: 'Baue die Schaltung zur Soll-Spalte der Wahrheitstabelle.',
    inputs: bits('a', 'b', 'c'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: '(~a & b & ~c | a & ~b & c | a & b & ~c) & 1' } },
    palette: ['NOT', 'AND', 'OR'],
    hint: 'Nimm die erste Zeile mit einer 1. Welche Eingänge sind dort 0? Kehre genau diese um und verlange mit AND, dass alle drei Bedingungen zugleich gelten.',
    principle:
      'Jede Wahrheitstabelle lässt sich so bauen: ein AND je Zeile mit einer 1, dann alles mit OR verbinden. NOT, AND und OR bestehen aus NAND. Darum reicht NAND für jede Logik. Oft geht es danach noch kleiner.',
    solution: buildSolution({ inputs: bits('a', 'b', 'c'), outputs: bits('out') }, (b) => {
      const [na, nb, nc] = [100, 250, 400].map((y) => b.add('NOT', 160, y));
      const terms = [
        [na, 'in:b', nc],
        ['in:a', nb, 'in:c'],
        ['in:a', 'in:b', nc],
      ].map(([x, y, z], i) => {
        const first = b.add('AND', 290, 80 + i * 160);
        const second = b.add('AND', 420, 100 + i * 160);
        b.wire(x, 0, first, 0);
        b.wire(y, 0, first, 1);
        b.wire(first, 0, second, 0);
        b.wire(z, 0, second, 1);
        return second;
      });
      b.wire('in:a', 0, na, 0);
      b.wire('in:b', 0, nb, 0);
      b.wire('in:c', 0, nc, 0);
      const o1 = b.add('OR', 550, 150);
      const o2 = b.add('OR', 550, 330);
      b.wire(terms[0], 0, o1, 0);
      b.wire(terms[1], 0, o1, 1);
      b.wire(o1, 0, o2, 0);
      b.wire(terms[2], 0, o2, 1);
      b.wire(o2, 0, 'out:out', 0);
    }),
  },
  {
    id: 'xor4',
    chapter: 'gates',
    title: 'Sparsames XOR',
    tag: 'Optimieren',
    optional: true,
    story: [
      'Aus OR, NAND und AND gebaut braucht ein XOR insgesamt 6 NAND-Gatter. Schaltungsbauer sparen gern: Weniger Gatter bedeuten weniger Platz, weniger Strom und oft eine schnellere Schaltung.',
      'Es geht mit nur 4 NAND-Gattern. Die Kunst: Ein Zwischenergebnis darf mehrfach verwendet werden.',
      'Schaffst du es selbst, ersetzt dein sparsames XOR das alte. Alle deine Bausteine, in denen XOR steckt, werden dann mit kleiner. Das ist eine Zusatzaufgabe, du kannst sie auch überspringen.',
    ],
    goal: 'Baue ein XOR aus höchstens 4 NAND-Gattern.',
    ...io2,
    spec: { type: 'expr', outputs: { out: 'a ^ b' } },
    maxNand: 4,
    improves: 'XOR',
    palette: ['NAND'],
    hint: 'Beginne mit NAND(a, b). Dieses Zwischenergebnis hilft dir zweimal: einmal zusammen mit a und einmal zusammen mit b.',
    principle:
      'Optimieren heißt, Teilergebnisse wiederzuverwenden. Das Zwischenergebnis NAND(a, b) steckt in beiden Hälften des XOR.',
    solution: buildSolution(io2, (b) => {
      const x = b.add('NAND', 220, 230);
      const p = b.add('NAND', 380, 140);
      const q = b.add('NAND', 380, 320);
      const o = b.add('NAND', 540, 230);
      b.wire('in:a', 0, x, 0);
      b.wire('in:b', 0, x, 1);
      b.wire('in:a', 0, p, 0);
      b.wire(x, 0, p, 1);
      b.wire('in:b', 0, q, 0);
      b.wire(x, 0, q, 1);
      b.wire(p, 0, o, 0);
      b.wire(q, 0, o, 1);
      b.wire(o, 0, 'out:out', 0);
    }),
  },
  {
    id: 'mystery',
    method: 'hold',
    chapter: 'gates',
    title: 'Der geheime Baustein',
    tag: 'Rätsel',
    story: [
      'In der Bauteilleiste liegt ein Baustein mit einem Fragezeichen. Niemand verrät dir, was er tut. Du kannst nicht hineinschauen, aber du kannst ihn ausprobieren.',
      'Verbinde ihn mit drei Schaltern und einer Lampe und teste alle Stellungen. Schreibe dir auf, was herauskommt. Erkennst du das Muster?',
      'Dann baust du ihn aus deinen eigenen Gattern nach. Die Soll-Werte bekommst du nicht gezeigt: Dein Experiment ist die einzige Quelle.',
    ],
    goal: 'Baue den geheimen Baustein mit deinen eigenen Gattern nach (ohne ihn selbst zu benutzen).',
    inputs: bits('a', 'b', 'c'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: 'a ? b : c' } },
    hideExpected: true,
    forbid: ['MYSTERY'],
    palette: ['MYSTERY', 'NAND', 'NOT', 'AND', 'OR', 'XOR'],
    produces: {
      id: 'MUX',
      name: 'Multiplexer',
      symbol: 'MUX',
      description: 'Wählt aus: sel = 0 → a, sel = 1 → b.',
      pins: [
        { name: 'sel', from: 'a' },
        { name: 'a', from: 'c' },
        { name: 'b', from: 'b' },
      ],
    },
    hint: 'Schau, was passiert, wenn a = 0 ist, und was, wenn a = 1 ist. Welcher der beiden anderen Eingänge kommt jeweils heraus?',
    principle:
      'Der geheime Baustein ist ein Multiplexer (MUX), eine Weiche: Das Steuersignal a wählt, welcher der beiden anderen Eingänge durchkommt. out = (a UND b) ODER (NICHT a UND c). In deiner Bibliothek heißen die Anschlüsse ab jetzt sel, a und b: Bei sel = 0 kommt a heraus, bei sel = 1 kommt b.',
    solution: buildSolution({ inputs: bits('a', 'b', 'c'), outputs: bits('out') }, (b) => {
      const n = b.add('NOT', 190, 70);
      const t1 = b.add('AND', 330, 150);
      const t2 = b.add('AND', 330, 320);
      const o = b.add('OR', 510, 240);
      b.wire('in:a', 0, n, 0);
      b.wire('in:a', 0, t1, 0);
      b.wire('in:b', 0, t1, 1);
      b.wire(n, 0, t2, 0);
      b.wire('in:c', 0, t2, 1);
      b.wire(t1, 0, o, 0);
      b.wire(t2, 0, o, 1);
      b.wire(o, 0, 'out:out', 0);
    }),
  },
  {
    id: 'hold',
    chapter: 'gates',
    title: 'Zwei Fälle, zwei Tabellen',
    tag: 'Methode',
    method: 'hold',
    story: [
      'Drei Eingänge ergeben acht Zeilen. Das wirkt viel. Halte deshalb a fest und lies die Tabelle in zwei Hälften.',
      'Obere Hälfte (a = 0): Was macht out mit b und c? Untere Hälfte (a = 1): Und jetzt? Baue beide Antworten und lass a entscheiden, welche gilt.',
    ],
    goal: 'Baue die Schaltung zur Soll-Spalte der Wahrheitstabelle.',
    inputs: bits('a', 'b', 'c'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: '(a ? ~c : b & c) & 1' } },
    palette: ['NOT', 'AND', 'OR'],
    hint: 'In der einen Hälfte genügt ein AND, in der anderen ein NOT. Wie sorgst du dafür, dass immer nur eine Hälfte zählt?',
    principle:
      'Wer einen Eingang festhält, macht aus einer großen Aufgabe zwei kleine. Zusammengesetzt wird mit einer Weiche: (NICHT a UND Fall 0) ODER (a UND Fall 1).',
    solution: buildSolution({ inputs: bits('a', 'b', 'c'), outputs: bits('out') }, (b) => {
      const na = b.add('NOT', 170, 90);
      const bc = b.add('AND', 170, 220);
      const nc = b.add('NOT', 170, 380);
      const zero = b.add('AND', 340, 160);
      const one = b.add('AND', 340, 320);
      const o = b.add('OR', 510, 240);
      b.wire('in:a', 0, na, 0);
      b.wire('in:b', 0, bc, 0);
      b.wire('in:c', 0, bc, 1);
      b.wire('in:c', 0, nc, 0);
      b.wire(na, 0, zero, 0);
      b.wire(bc, 0, zero, 1);
      b.wire('in:a', 0, one, 0);
      b.wire(nc, 0, one, 1);
      b.wire(zero, 0, o, 0);
      b.wire(one, 0, o, 1);
      b.wire(o, 0, 'out:out', 0);
    }),
  },
  {
    id: 'repair-vote',
    method: 'debug',
    cause: 'Das Paar a und c wurde mit OR statt mit AND abgefragt. Dadurch reichte eine einzige der beiden Stimmen.',
    chapter: 'gates',
    title: 'Die schiefe Abstimmung',
    tag: 'Reparatur',
    story: [
      'Drei Personen stimmen ab: a, b und c. Die Lampe soll leuchten, wenn mindestens zwei von ihnen dafür sind.',
      'Die Schaltung fragt jedes Paar einzeln ab. Trotzdem reicht manchmal eine einzige Stimme. Irgendwo sitzt das falsche Gatter.',
    ],
    goal: 'out = 1 genau dann, wenn mindestens zwei der drei Eingänge 1 sind.',
    ...VOTE_IO,
    spec: { type: 'expr', outputs: { out: '(a & b) | (a & c) | (b & c)' } },
    start: brokenCircuit(voteCircuit(true)),
    palette: ['AND', 'OR'],
    hint: 'Bei welchen einzelnen Stimmen leuchtet die Lampe zu Unrecht? Welche Paare fragen diese Person ab? Vergleiche die Ausgänge der drei ersten Gatter.',
    principle:
      'Grenze den Fehler mit gezielten Eingaben ein: Immer nur ein Eingang auf 1 zeigt, welcher Zweig zu früh meldet. Dann prüft man die Zwischenergebnisse, nicht nur den Ausgang.',
    solution: voteCircuit(false),
  },

  // ---------------------------------------------------------------- Binärzahlen
  {
    id: 'bits-lamps',
    chapter: 'binary',
    title: 'Bits sichtbar machen',
    story: [
      'Ein einzelnes Bit kennt nur 0 und 1. Größere Zahlen schreibst du mit mehreren Stellen. Im Dezimalsystem ist jede Stelle zehnmal so viel wert wie die rechts davon: 1, 10, 100, …',
      'Im Binärsystem ist jede Stelle doppelt so viel wert: 1, 2, 4, 8, … Die Binärzahl 1011 bedeutet also 8 + 0 + 2 + 1 = 11. Mit 4 Bit passen die Zahlen von 0 bis 15 hinein.',
      'Links ist ein Zahlen-Schalter n mit 4 Bit. Klicke darin auf + oder −. Zerlege seinen Bus mit einem Teiler und zeige jedes Bit auf einer eigenen Lampe. Stelle danach 5, 10 und 15 ein: Welche Lampen leuchten, und warum?',
    ],
    goal: 'Zeige die vier Bits von n auf den Lampen b0 bis b3. b0 ist das niederwertigste Bit (Wert 1).',
    inputs: [bus('n', 4)],
    outputs: bits('b0', 'b1', 'b2', 'b3'),
    spec: {
      type: 'expr',
      outputs: { b0: 'n & 1', b1: '(n >> 1) & 1', b2: '(n >> 2) & 1', b3: '(n >> 3) & 1' },
    },
    palette: ['SPLIT:4:1'],
    hint: 'Der Teiler hat für jedes Bit einen Ausgang. b0 ist das Bit mit dem kleinsten Wert.',
    principle:
      'Ein Bus ist ein Bündel aus Einzelleitungen. Die Wertigkeit der Bits verdoppelt sich von rechts nach links: 1, 2, 4, 8, 16, …',
    solution: buildSolution({ inputs: [bus('n', 4)], outputs: bits('b0', 'b1', 'b2', 'b3') }, (b) => {
      const sp = b.add('SPLIT:4:1', 330, 200);
      b.wire('in:n', 0, sp, 0);
      for (let i = 0; i < 4; i++) b.wire(sp, i, `out:b${i}`, 0);
    }),
  },
  {
    id: 'bits-number',
    chapter: 'binary',
    title: 'Aus Bits wird eine Zahl',
    story: [
      'Jetzt umgekehrt: Vier einzelne Schalter sollen zusammen eine Zahl ergeben. Ein Bündler fasst Einzelleitungen zu einem Bus zusammen.',
      'Wenn alles verbunden ist: Welche Schalter brauchst du für die 9? Und welche für die 14? Rechne erst, schalte dann.',
    ],
    goal: 'n soll die Zahl sein, die die Schalter b0 (Wert 1), b1 (2), b2 (4) und b3 (8) darstellen.',
    inputs: bits('b0', 'b1', 'b2', 'b3'),
    outputs: [bus('n', 4)],
    spec: { type: 'expr', outputs: { n: 'b0 + 2*b1 + 4*b2 + 8*b3' } },
    palette: ['MERGE:4:1'],
    hint: 'Am Bündler zählt der Eingang b0 eins und b3 acht. Welcher Schalter gehört wohin?',
    principle: 'Der Wert einer Binärzahl ist die Summe der Wertigkeiten aller eingeschalteten Bits.',
    solution: buildSolution({ inputs: bits('b0', 'b1', 'b2', 'b3'), outputs: [bus('n', 4)] }, (b) => {
      const m = b.add('MERGE:4:1', 330, 200);
      for (let i = 0; i < 4; i++) b.wire(`in:b${i}`, 0, m, i);
      b.wire(m, 0, 'out:n', 0);
    }),
  },
  {
    id: 'lock',
    chapter: 'binary',
    title: 'Das Zahlenschloss',
    story: [
      'Eine Tür hat ein Schloss mit einem Zahlen-Schalter von 0 bis 15. Sie soll sich nur bei der richtigen Zahl öffnen: der 13.',
      'Deine Schaltung sieht aber keine 13, sondern nur vier Bits. Rechne zuerst auf Papier: Welche Stellen (8, 4, 2, 1) ergeben zusammen 13?',
      'Pass auf, dass sich die Tür nicht auch bei der 15 öffnet.',
    ],
    goal: 'auf soll nur dann 1 sein, wenn n = 13 ist.',
    inputs: [bus('n', 4)],
    outputs: bits('auf'),
    spec: { type: 'expr', outputs: { auf: 'n == 13' } },
    palette: ['SPLIT:4:1', 'NOT', 'AND'],
    hint: 'Manche Bits müssen 1 sein, damit die Tür aufgeht. Aber mindestens eines muss 0 sein. Wie fragst du „ist dieses Bit 0?“ ab?',
    principle:
      '13 ist binär 1101, denn 8 + 4 + 1 = 13. Eine Zahl erkennt man, indem man jedes Bit einzeln prüft: Einsen direkt, Nullen mit NOT, und AND verlangt, dass alles zugleich stimmt. Genauso findet ein Computer später die richtige Speicheradresse.',
    solution: buildSolution({ inputs: [bus('n', 4)], outputs: bits('auf') }, (b) => {
      const sp = b.add('SPLIT:4:1', 150, 200);
      const n = b.add('NOT', 290, 210);
      const a1 = b.add('AND', 420, 130);
      const a2 = b.add('AND', 420, 290);
      const a3 = b.add('AND', 550, 210);
      b.wire('in:n', 0, sp, 0);
      b.wire(sp, 1, n, 0);
      b.wire(sp, 0, a1, 0);
      b.wire(n, 0, a1, 1);
      b.wire(sp, 2, a2, 0);
      b.wire(sp, 3, a2, 1);
      b.wire(a1, 0, a3, 0);
      b.wire(a2, 0, a3, 1);
      b.wire(a3, 0, 'out:auf', 0);
    }),
  },
  {
    id: 'repair-lock',
    method: 'debug',
    cause: 'Ein NOT hing am Bit mit dem Wert 2 statt am Bit mit dem Wert 1. Deshalb öffnete das Schloss bei 5.',
    chapter: 'binary',
    title: 'Das verstellte Schloss',
    tag: 'Reparatur',
    story: [
      'Dieses Schloss soll sich nur bei der 6 öffnen. Es öffnet sich aber bei einer anderen Zahl.',
      'Finde zuerst heraus, bei welcher. Schreibe dann beide Zahlen binär untereinander: In welchen Stellen unterscheiden sie sich?',
    ],
    goal: 'auf soll nur dann 1 sein, wenn n = 6 ist.',
    ...LOCK_IO,
    spec: { type: 'expr', outputs: { auf: 'n == 6' } },
    start: brokenCircuit(lock6Circuit(true)),
    palette: ['SPLIT:4:1', 'NOT', 'AND'],
    hint: 'Jedes Bit wird entweder direkt oder umgekehrt geprüft. Welche Stellen müssen bei der 6 eine 1 sein, und welche eine 0?',
    principle:
      'Wenn eine Schaltung bei der falschen Eingabe anspricht, verrät genau diese Eingabe den Fehler: Die Bits, in denen sie sich von der richtigen unterscheidet, sind falsch verdrahtet.',
    solution: lock6Circuit(false),
  },

  // ---------------------------------------------------------------- Arithmetik
  {
    id: 'halfadder',
    chapter: 'arith',
    title: 'Der Halbaddierer',
    story: [
      'Jetzt rechnet dein Computer zum ersten Mal! Im Binärsystem gilt: 0+0 = 0, 0+1 = 1, 1+0 = 1 und 1+1 = 10 (also „0, eins im Sinn“).',
      'Ein Halbaddierer addiert zwei Bits. Er hat zwei Ausgänge: die Summe (sum) und den Übertrag (carry).',
      'Schau dir die Spalten sum und carry in der Wahrheitstabelle genau an. Kommen sie dir bekannt vor?',
    ],
    goal: 'Addiere a und b: sum ist die Einerstelle, carry der Übertrag.',
    inputs: bits('a', 'b'),
    outputs: bits('sum', 'carry'),
    spec: { type: 'expr', outputs: { sum: 'a ^ b', carry: 'a & b' } },
    prediction: {
      question: 'Können sum und carry gleichzeitig 1 sein?',
      choices: ['ja, bei 1 + 1', 'nein, nie'],
      correct: 1,
      explain:
        '1 + 1 ist binär 10: Der Übertrag ist 1, die Einerstelle aber 0. 11 wäre 3, und so viel ergeben zwei einzelne Bits nie.',
    },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR'],
    produces: { id: 'HA', name: 'Halbaddierer', symbol: 'HA', description: 'Addiert zwei Bits zu Summe und Übertrag.' },
    hint: 'Vergleiche jede Ausgangsspalte einzeln mit den Gattern, die du schon hast. Für jede Spalte reicht ein einziges.',
    principle: 'Die Summe zweier Bits ist 1, wenn genau eines 1 ist (XOR). Ein Übertrag entsteht nur bei 1+1 (AND).',
    solution: buildSolution({ inputs: bits('a', 'b'), outputs: bits('sum', 'carry') }, (b) => {
      const x = b.add('XOR', 360, 170);
      const a = b.add('AND', 360, 310);
      b.wire('in:a', 0, x, 0);
      b.wire('in:b', 0, x, 1);
      b.wire('in:a', 0, a, 0);
      b.wire('in:b', 0, a, 1);
      b.wire(x, 0, 'out:sum', 0);
      b.wire(a, 0, 'out:carry', 0);
    }),
  },
  {
    id: 'fulladder',
    chapter: 'arith',
    title: 'Der Volladdierer',
    story: [
      'Wer mehrstellige Zahlen addiert, muss den Übertrag der vorherigen Stelle mitrechnen. Ein Volladdierer addiert deshalb drei Bits: a, b und den eingehenden Übertrag c.',
      'Dein Halbaddierer steht dir jetzt als Baustein zur Verfügung.',
    ],
    goal: 'Addiere a + b + c. sum ist die Einerstelle, carry der Übertrag.',
    inputs: bits('a', 'b', 'c'),
    outputs: bits('sum', 'carry'),
    spec: { type: 'expr', outputs: { sum: 'a ^ b ^ c', carry: '(a & b) | (a & c) | (b & c)' } },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'HA'],
    produces: { id: 'FA', name: 'Volladdierer', symbol: 'VA', description: 'Addiert drei Bits zu Summe und Übertrag.' },
    hint: 'Rechne in zwei Schritten: erst a + b, dann das Ergebnis + c. Überlege danach: Kann in beiden Schritten zugleich ein Übertrag entstehen?',
    principle:
      'a + b + c kann man in zwei Schritten rechnen: (a + b) + c. Es kann höchstens in einem der beiden Schritte ein Übertrag entstehen.',
    solution: buildSolution({ inputs: bits('a', 'b', 'c'), outputs: bits('sum', 'carry') }, (b) => {
      const h1 = b.add('HA', 200, 160);
      const h2 = b.add('HA', 360, 230);
      const o = b.add('OR', 520, 320);
      b.wire('in:a', 0, h1, 0);
      b.wire('in:b', 0, h1, 1);
      b.wire(h1, 0, h2, 0);
      b.wire('in:c', 0, h2, 1);
      b.wire(h2, 0, 'out:sum', 0);
      b.wire(h1, 1, o, 0);
      b.wire(h2, 1, o, 1);
      b.wire(o, 0, 'out:carry', 0);
    }),
  },
  {
    id: 'add4',
    method: 'smallfirst',
    chapter: 'arith',
    title: '4-Bit-Addierer',
    story: [
      'Jetzt wird es ernst: Dein Computer soll zwei Zahlen von 0 bis 15 addieren. Jede Zahl besteht aus 4 Bit und läuft über eine dicke Leitung, einen Bus.',
      'Mit einem Teiler zerlegst du den Bus in einzelne Bits, mit einem Bündler fügst du Bits wieder zu einem Bus zusammen.',
      'Denke an das schriftliche Addieren: Du rechnest Stelle für Stelle von rechts nach links und nimmst den Übertrag mit. Wie viele Volladdierer brauchst du, und wohin geht ihr Übertrag? Ein unverbundener Eingang hat immer den Wert 0.',
    ],
    goal: 'Berechne s = a + b + cin. cout ist der Übertrag aus der obersten Stelle (Wert 16).',
    ...ADD4_IO,
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 4' } },
    prediction: {
      question: 'a = 15, b = 1. Was zeigt s?',
      choices: ['16', '15', '0'],
      correct: 2,
      explain: '16 passt nicht in 4 Bit. s springt auf 0, und cout meldet den Übertrag mit dem Wert 16.',
    },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'HA', 'FA', 'SPLIT:4:1', 'MERGE:4:1'],
    produces: {
      id: 'ADD4',
      name: '4-Bit-Addierer',
      symbol: '+4',
      description: 'Addiert zwei 4-Bit-Zahlen mit Übertrag.',
    },
    hint: 'Baue zuerst nur die Stelle mit dem Wert 1 und probiere sie mit kleinen Zahlen aus. Entsteht dabei ein Übertrag, gehört er zur nächsthöheren Stelle.',
    principle:
      'Ripple-Carry-Addierer: Wie beim schriftlichen Addieren wird Stelle für Stelle addiert und der Übertrag weitergereicht. Ein Bus ist nur eine praktische Bündelung von Einzelleitungen.',
    solution: add4Circuit(false),
  },
  {
    id: 'repair-add4',
    method: 'debug',
    cause: 'Der Übertrag in die dritte Stelle fehlte, und am Bündler waren die Summenbits 2 und 3 vertauscht.',
    chapter: 'arith',
    title: 'Der Addierer rechnet falsch',
    tag: 'Reparatur',
    story: [
      'Jemand hat einen 4-Bit-Addierer verdrahtet, aber er rechnet manchmal falsch. Kleine Zahlen gehen, bei anderen kommt Unsinn heraus.',
      'Fehlersuche ist eine der wichtigsten Fähigkeiten beim Bauen von Computern. Finde heraus, bei welchen Zahlen es schiefgeht, und überlege, welche Stelle des Addierers dafür zuständig ist. Es sind zwei Fehler.',
    ],
    goal: 'Repariere den Addierer, sodass er s = a + b + cin richtig berechnet. Du musst nur Leitungen ändern.',
    ...ADD4_IO,
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 4' } },
    start: add4Circuit(true),
    palette: ['FA', 'SPLIT:4:1', 'MERGE:4:1'],
    hint: 'Probiere 3 + 1 und 7 + 1, danach 4 + 0 und 8 + 0. Bei welcher Stelle geht es schief? Schau dir dort an, was hineingeht und wohin das Ergebnis läuft.',
    principle:
      'Beim Debuggen grenzt man den Fehler ein: Welche Eingaben sind falsch, welche richtig? Daraus ergibt sich, welcher Teil der Schaltung beteiligt ist.',
    solution: add4Circuit(false),
  },
  {
    id: 'add16',
    chapter: 'arith',
    title: '16-Bit-Addierer',
    story: [
      'Dein 4-Bit-Addierer ist jetzt ein Baustein. Mit mehreren davon addierst du Zahlen bis 65535, ohne dich noch um einzelne Gatter zu kümmern.',
      'Ein Teiler 16→4×4 zerlegt einen 16-Bit-Bus in vier 4-Bit-Teile. Was müssen sich die Addierer untereinander weitersagen?',
      'Doppelklicke später auf einen Baustein, um seine innere Schaltung zu sehen. Schicht für Schicht erreichst du die NAND-Gatter und darunter die Relais.',
    ],
    goal: 'Berechne s = a + b + cin für 16-Bit-Zahlen. cout ist der Übertrag aus der obersten Stelle.',
    inputs: [bus('a', 16), bus('b', 16), ...bits('cin')],
    outputs: [bus('s', 16), ...bits('cout')],
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 16' } },
    palette: ['ADD4', 'SPLIT:16:4', 'MERGE:16:4'],
    produces: {
      id: 'ADD16',
      name: '16-Bit-Addierer',
      symbol: '+16',
      description: 'Addiert zwei 16-Bit-Zahlen mit Übertrag.',
    },
    hint: 'Es ist derselbe Aufbau wie beim 4-Bit-Addierer, nur eine Ebene höher: Statt einzelner Bits bekommt jeder Addierer ein 4-Bit-Stück.',
    principle: 'Hierarchie: Ein größerer Baustein besteht aus mehreren kleineren, die selbst schon geprüft sind.',
    solution: buildSolution(
      { inputs: [bus('a', 16), bus('b', 16), ...bits('cin')], outputs: [bus('s', 16), ...bits('cout')] },
      (b) => {
        const sa = b.add('SPLIT:16:4', 150, 90);
        const sb = b.add('SPLIT:16:4', 150, 290);
        const add = [0, 1, 2, 3].map((i) => b.add('ADD4', 310 + i * 60, 30 + i * 100));
        const m = b.add('MERGE:16:4', 560, 150);
        b.wire('in:a', 0, sa, 0);
        b.wire('in:b', 0, sb, 0);
        add.forEach((f, i) => {
          b.wire(sa, i, f, 0);
          b.wire(sb, i, f, 1);
          if (i === 0) b.wire('in:cin', 0, f, 2);
          else b.wire(add[i - 1], 1, f, 2);
          b.wire(f, 0, m, i);
        });
        b.wire(m, 0, 'out:s', 0);
        b.wire(add[3], 1, 'out:cout', 0);
      },
    ),
  },
  {
    id: 'negate',
    chapter: 'arith',
    title: 'Negative Zahlen',
    story: [
      'Wie speichert ein Computer eine negative Zahl, wenn es nur Bits gibt? Mit dem Zweierkomplement: Man kehrt alle Bits um und addiert 1.',
      'Beispiel mit 4 Bit: Die 3 ist 0011. Umgekehrt ergibt das 1100, plus 1 ist 1101. Das ist −3, denn 0011 + 1101 = 10000, und die oberste 1 fällt weg, weil nur 4 Bit Platz sind.',
      'Dieselben Bits 1101 können 13 oder −3 bedeuten. Es kommt nur darauf an, wie man sie liest. Mit dem Knopf „± Vorzeichen“ oben wechselst du die Lesart. Mit Vorzeichen reichen 4 Bit von −8 bis 7.',
    ],
    goal: 'Berechne neg = −a im Zweierkomplement mit 4 Bit.',
    inputs: [bus('a', 4)],
    outputs: [bus('neg', 4)],
    spec: { type: 'expr', outputs: { neg: '-a' } },
    signed: true,
    prediction: {
      question: 'Mit 4 Bit und Vorzeichen: Was wird aus −8, wenn du das Vorzeichen umkehrst?',
      choices: ['8', '−8', '0'],
      correct: 1,
      explain: 'Eine +8 gibt es mit 4 Bit nicht. 1000 umgekehrt ist 0111, plus 1 ist wieder 1000, also −8.',
    },
    palette: ['NOT', 'ADD4', 'SPLIT:4:1', 'MERGE:4:1', 'CONST'],
    produces: {
      id: 'NEG4',
      name: 'Negierer 4 Bit',
      symbol: '−a',
      description: 'Bildet das Zweierkomplement einer 4-Bit-Zahl.',
    },
    hint: 'Umkehren kannst du nur einzelne Bits, also musst du den Bus zerlegen. Und für die +1: Welcher Anschluss des Addierers zählt genau 1 dazu?',
    principle:
      'Zweierkomplement: −a = (NICHT a) + 1. Mit Vorzeichen reichen 4 Bit von −8 bis 7. Eine +8 gibt es nicht, deshalb wird aus −8 beim Vorzeichenwechsel wieder −8. So etwas heißt Überlauf.',
    solution: buildSolution({ inputs: [bus('a', 4)], outputs: [bus('neg', 4)] }, (b) => {
      const sp = b.add('SPLIT:4:1', 130, 130);
      const nots = [0, 1, 2, 3].map((i) => b.add('NOT', 260, 30 + i * 80));
      const m = b.add('MERGE:4:1', 380, 130);
      const one = b.const(1, 1, 380, 290);
      const add = b.add('ADD4', 500, 110);
      b.wire('in:a', 0, sp, 0);
      nots.forEach((n, i) => {
        b.wire(sp, i, n, 0);
        b.wire(n, 0, m, i);
      });
      b.wire(m, 0, add, 0);
      b.wire(one, 0, add, 2);
      b.wire(add, 0, 'out:neg', 0);
    }),
  },

  // ---------------------------------------------------------------- Multiplexer und ALU
  {
    id: 'mux4',
    chapter: 'alu',
    title: 'Eine Weiche für 4 Bit',
    story: [
      'Ein Rechenwerk kann viele Dinge: addieren, subtrahieren, vergleichen. Am Ende braucht es aber nur ein Ergebnis. Zum Auswählen dient die Weiche aus dem Rätsel, der Multiplexer: Bei sel = 0 kommt a heraus, bei sel = 1 kommt b.',
      'Bisher schaltet sie nur ein einzelnes Bit. Zahlen haben aber 4 Bit. Wie viele Weichen brauchst du, und was haben sie gemeinsam?',
    ],
    goal: 'out soll a sein, wenn sel = 0, und b, wenn sel = 1.',
    inputs: [...bits('sel'), bus('a', 4), bus('b', 4)],
    outputs: [bus('out', 4)],
    spec: { type: 'expr', outputs: { out: 'sel ? b : a' } },
    prediction: {
      question: 'sel = 1. Du änderst nur a. Ändert sich out?',
      choices: ['ja', 'nein'],
      correct: 1,
      explain: 'Bei sel = 1 kommt b durch. a wird zwar weiter angelegt, erreicht den Ausgang aber nicht.',
    },
    palette: ['MUX', 'SPLIT:4:1', 'MERGE:4:1'],
    produces: {
      id: 'MUX4',
      name: 'Multiplexer 4 Bit',
      symbol: 'MUX4',
      description: 'Wählt zwischen zwei 4-Bit-Zahlen: sel = 0 → a, sel = 1 → b.',
    },
    hint: 'Kümmere dich zuerst nur um Bit 0: je ein Bit aus a und b, dazu sel. Die anderen Bits funktionieren genauso.',
    principle:
      'Ein Steuersignal kann ein ganzes Bündel von Leitungen gleichzeitig umschalten. So „wählt“ ein Computer zwischen Rechenwegen.',
    solution: buildSolution({ inputs: [...bits('sel'), bus('a', 4), bus('b', 4)], outputs: [bus('out', 4)] }, (b) => {
      const sa = b.add('SPLIT:4:1', 150, 60);
      const sb = b.add('SPLIT:4:1', 150, 330);
      const mux = [0, 1, 2, 3].map((i) => b.add('MUX', 330, 30 + i * 100));
      const m = b.add('MERGE:4:1', 520, 150);
      b.wire('in:a', 0, sa, 0);
      b.wire('in:b', 0, sb, 0);
      mux.forEach((x, i) => {
        b.wire('in:sel', 0, x, 0);
        b.wire(sb, i, x, 2);
        b.wire(sa, i, x, 1);
        b.wire(x, 0, m, i);
      });
      b.wire(m, 0, 'out:out', 0);
    }),
  },
  {
    id: 'zero4',
    chapter: 'alu',
    title: 'Ist die Zahl null?',
    story: [
      'Ein Rechenwerk sagt nicht nur das Ergebnis, sondern auch etwas darüber: ist es null? Ist es negativ? Mit solchen Hinweisen entscheidet ein Programm später, wie es weitergeht, zum Beispiel „wiederhole, bis der Zähler null ist“.',
      'Eine Zahl ist genau dann null, wenn kein einziges ihrer Bits 1 ist.',
    ],
    goal: 'z soll 1 sein, wenn a = 0, sonst 0.',
    inputs: [bus('a', 4)],
    outputs: bits('z'),
    spec: { type: 'expr', outputs: { z: 'a == 0' } },
    palette: ['NOT', 'OR', 'SPLIT:4:1'],
    produces: {
      id: 'ZERO4',
      name: 'Null-Erkennung',
      symbol: '=0',
      description: 'Zeigt 1, wenn alle 4 Bits der Zahl 0 sind.',
    },
    hint: 'Mit OR findest du heraus, ob mindestens ein Bit 1 ist. Wie viele OR brauchst du für vier Bits? Und was ist das Gegenteil von „mindestens eins ist 1“?',
    principle: 'Null erkennen heißt: „irgendein Bit ist 1“ (OR über alle Bits) und das Ergebnis umkehren.',
    solution: buildSolution({ inputs: [bus('a', 4)], outputs: bits('z') }, (b) => {
      const sp = b.add('SPLIT:4:1', 150, 200);
      const o1 = b.add('OR', 310, 120);
      const o2 = b.add('OR', 310, 290);
      const o3 = b.add('OR', 450, 200);
      const n = b.add('NOT', 580, 210);
      b.wire('in:a', 0, sp, 0);
      b.wire(sp, 0, o1, 0);
      b.wire(sp, 1, o1, 1);
      b.wire(sp, 2, o2, 0);
      b.wire(sp, 3, o2, 1);
      b.wire(o1, 0, o3, 0);
      b.wire(o2, 0, o3, 1);
      b.wire(o3, 0, n, 0);
      b.wire(n, 0, 'out:z', 0);
    }),
  },
  {
    id: 'sub4',
    chapter: 'alu',
    title: 'Subtrahieren',
    story: [
      'Jetzt zahlt sich das Zweierkomplement aus: Wer negative Zahlen kennt und addieren kann, kann auch subtrahieren. Eine neue Rechenschaltung brauchst du dafür nicht.',
      'Achte auf die Grenzen: 7 − (−3) wäre 10, aber mit Vorzeichen endet der Bereich bei 7. Was zeigt deine Schaltung dann?',
    ],
    goal: 'd soll a − b sein (4 Bit, im Zweierkomplement).',
    inputs: [bus('a', 4), bus('b', 4)],
    outputs: [bus('d', 4)],
    spec: { type: 'expr', outputs: { d: 'a - b' } },
    signed: true,
    palette: ['NEG4', 'ADD4'],
    produces: { id: 'SUB4', name: 'Subtrahierer 4 Bit', symbol: '−4', description: 'Berechnet a − b mit 4 Bit.' },
    hint: 'Schreibe a − b als Addition. Welche Zahl musst du dann zu a addieren?',
    principle:
      'Subtraktion ist Addition mit der Gegenzahl: a − b = a + (−b). Passt das Ergebnis nicht in −8 bis 7, läuft die Zahl über und kommt am anderen Ende wieder herein: 7 − (−3) ergibt −6 statt 10.',
    solution: buildSolution({ inputs: [bus('a', 4), bus('b', 4)], outputs: [bus('d', 4)] }, (b) => {
      const neg = b.add('NEG4', 250, 300);
      const add = b.add('ADD4', 440, 160);
      b.wire('in:b', 0, neg, 0);
      b.wire('in:a', 0, add, 0);
      b.wire(neg, 0, add, 1);
      b.wire(add, 0, 'out:d', 0);
    }),
  },
  {
    id: 'lookahead4',
    chapter: 'arith',
    title: 'Übertrag voraus',
    tag: 'Tiefgang',
    method: 'tradeoff',
    optional: true,
    story: [
      'Dein 4-Bit-Addierer rechnet Stelle für Stelle: Jeder Übertrag wartet auf den vorigen. Bei 4 Bit ist das noch schnell, bei 16 Bit nicht mehr.',
      'Ein Trick: Fasse Stellen zu Gruppen zusammen. Eine Gruppe erzeugt selbst einen Übertrag (G), oder sie gibt einen weiter, den sie von unten bekommt (P). Dann rechnen die Gruppen gleichzeitig.',
      'Baue dasselbe Ergebnis wie beim 4-Bit-Addierer, aber mit höchstens der angegebenen Anzahl NAND-Stufen. Die Tiefe misst das Spiel für dich.',
    ],
    goal: 'Berechne s = a + b + cin und cout wie beim 4-Bit-Addierer, mit höchstens 18 NAND-Stufen bis zum Ausgang.',
    ...ADD4_IO,
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 4' } },
    maxDepth: 18,
    palette: ['AND', 'OR', 'XOR', 'SPLIT:4:1', 'MERGE:4:1'],
    hint: 'Für den Übertrag reicht pro Stelle t = a ODER b (weitergeben) und g = a AND b (erzeugen). Der Übertrag nach zwei Stellen ist g1 ODER (t1 UND g0). Fasse zwei Stellen zu einer Gruppe zusammen und rechne danach mit der Gruppe weiter.',
    principle:
      'Der Übertrag muss nicht Stelle für Stelle warten. Gruppen sagen vorab, ob sie einen Übertrag erzeugen (G) oder weitergeben (T). So wird die längste Kette kürzer, dafür steigt die Zahl der Gatter. Das ist der typische Tausch in der Technik: Tempo gegen Größe. Der Ripple-Addierer hat 22 Stufen, diese Fassung 18.',
    solution: buildSolution({ ...ADD4_IO }, (b) => {
      const gate = (type: string, col: number, row: number, x: [string, number], y: [string, number]): string => {
        const id = b.add(type, 140 + col * 120, 30 + row * 58);
        b.wire(x[0], x[1], id, 0);
        b.wire(y[0], y[1], id, 1);
        return id;
      };
      const pn = (id: string): [string, number] => [id, 0];
      const cin: [string, number] = ['in:cin', 0];
      const sa = b.add('SPLIT:4:1', 140, 30);
      const sb = b.add('SPLIT:4:1', 140, 330);
      b.wire('in:a', 0, sa, 0);
      b.wire('in:b', 0, sb, 0);
      const A = [0, 1, 2, 3].map((i): [string, number] => [sa, i]);
      const B = [0, 1, 2, 3].map((i): [string, number] => [sb, i]);
      // p: Summe (a XOR b). t und g: für den Übertrag (t = a ODER b ist dafür schneller).
      const P = [0, 1, 2, 3].map((i) => gate('XOR', 1, i, A[i], B[i]));
      const T = [0, 1, 2, 3].map((i) => gate('OR', 1, 4 + i, A[i], B[i]));
      const G = [0, 1, 2, 3].map((i) => gate('AND', 1, 8 + i, A[i], B[i]));
      const tg0 = gate('AND', 2, 0, pn(T[1]), pn(G[0]));
      const G10 = gate('OR', 3, 0, pn(G[1]), pn(tg0));
      const T10 = gate('AND', 2, 1, pn(T[1]), pn(T[0]));
      const t0cin = gate('AND', 2, 2, pn(T[0]), cin);
      const c1 = gate('OR', 3, 1, pn(G[0]), pn(t0cin));
      const T10cin = gate('AND', 3, 2, pn(T10), cin);
      const c2 = gate('OR', 4, 0, pn(G10), pn(T10cin));
      const t3g2 = gate('AND', 2, 3, pn(T[3]), pn(G[2]));
      const G32 = gate('OR', 3, 3, pn(G[3]), pn(t3g2));
      const T32 = gate('AND', 2, 4, pn(T[3]), pn(T[2]));
      const t2G10 = gate('AND', 4, 5, pn(T[2]), pn(G10));
      const G210 = gate('OR', 5, 5, pn(G[2]), pn(t2G10));
      const T210 = gate('AND', 3, 6, pn(T[2]), pn(T10));
      const T210cin = gate('AND', 4, 6, pn(T210), cin);
      const c3 = gate('OR', 6, 6, pn(G210), pn(T210cin));
      const T32G10 = gate('AND', 4, 7, pn(T32), pn(G10));
      const G3210 = gate('OR', 5, 7, pn(G32), pn(T32G10));
      const T3210 = gate('AND', 3, 8, pn(T32), pn(T10));
      const T3210cin = gate('AND', 4, 8, pn(T3210), cin);
      const c4 = gate('OR', 6, 8, pn(G3210), pn(T3210cin));
      const s0 = gate('XOR', 2, 10, pn(P[0]), cin);
      const s1 = gate('XOR', 4, 10, pn(P[1]), pn(c1));
      const s2 = gate('XOR', 5, 10, pn(P[2]), pn(c2));
      const s3 = gate('XOR', 7, 10, pn(P[3]), pn(c3));
      const m = b.add('MERGE:4:1', 1100, 200);
      [s0, s1, s2, s3].forEach((x, i) => b.wire(x, 0, m, i));
      b.wire(m, 0, 'out:s', 0);
      b.wire(c4, 0, 'out:cout', 0);
    }),
  },
  {
    id: 'addsub4',
    chapter: 'alu',
    title: 'Addieren oder Subtrahieren',
    story: [
      'Ein Rechenwerk bekommt ein Steuersignal und entscheidet damit, welche Rechnung es ausführt. Das ist der erste Schritt zur ALU („Arithmetic Logic Unit“, Rechenwerk).',
      'Das Steuersignal heißt hier sub: 0 bedeutet addieren, 1 bedeutet subtrahieren. Muss die Entscheidung eigentlich vor dem Rechnen fallen?',
    ],
    goal: 'r soll a + b sein, wenn sub = 0, und a − b, wenn sub = 1.',
    inputs: [bus('a', 4), bus('b', 4), ...bits('sub')],
    outputs: [bus('r', 4)],
    spec: { type: 'expr', outputs: { r: 'sub ? a - b : a + b' } },
    signed: true,
    palette: ['ADD4', 'SUB4', 'MUX4'],
    produces: {
      id: 'ADDSUB4',
      name: 'Addierer/Subtrahierer',
      symbol: '±4',
      description: 'Addiert oder subtrahiert, je nach Steuersignal sub.',
    },
    hint: 'Ein Rechenwerk darf beide Ergebnisse ausrechnen, auch wenn nur eines gebraucht wird. Welcher Baustein wählt danach aus?',
    principle:
      'Computer rechnen oft alles aus und wählen dann das Ergebnis aus. Das ist einfacher, als die Schaltung umzubauen.',
    solution: buildSolution({ inputs: [bus('a', 4), bus('b', 4), ...bits('sub')], outputs: [bus('r', 4)] }, (b) => {
      const add = b.add('ADD4', 280, 80);
      const sub = b.add('SUB4', 280, 280);
      const mux = b.add('MUX4', 470, 190);
      b.wire('in:a', 0, add, 0);
      b.wire('in:b', 0, add, 1);
      b.wire('in:a', 0, sub, 0);
      b.wire('in:b', 0, sub, 1);
      b.wire('in:sub', 0, mux, 0);
      b.wire(add, 0, mux, 1);
      b.wire(sub, 0, mux, 2);
      b.wire(mux, 0, 'out:r', 0);
    }),
  },
  {
    id: 'addsub4-one',
    chapter: 'alu',
    title: 'Ein Addierer für beides',
    tag: 'Optimieren',
    optional: true,
    story: [
      'Dein letztes Rechenwerk rechnet immer beides aus und wirft ein Ergebnis weg. Das kostet viele Gatter. Es geht mit einem einzigen 4-Bit-Addierer.',
      'Zur Erinnerung: −b bekommst du, indem du alle Bits von b umkehrst und 1 addierst. Beides soll aber nur passieren, wenn sub = 1 ist.',
      'Schaffst du es selbst, ersetzt diese Fassung deinen Addierer/Subtrahierer. Das ist eine Zusatzaufgabe, du kannst sie auch überspringen.',
    ],
    goal: 'r soll a + b sein, wenn sub = 0, und a − b, wenn sub = 1. Verwende höchstens einen 4-Bit-Addierer.',
    inputs: [bus('a', 4), bus('b', 4), ...bits('sub')],
    outputs: [bus('r', 4)],
    spec: { type: 'expr', outputs: { r: 'sub ? a - b : a + b' } },
    maxParts: { ADD4: 1 },
    improves: 'ADDSUB4',
    signed: true,
    palette: ['XOR', 'ADD4', 'SPLIT:4:1', 'MERGE:4:1'],
    hint: 'Was macht XOR mit einem Bit, wenn der andere Eingang 0 ist? Und wenn er 1 ist? Überlege danach, woher die +1 kommt.',
    principle:
      'XOR ist ein Umkehrer zum Ein- und Ausschalten: b XOR 0 = b, b XOR 1 = NICHT b. Dasselbe Steuersignal liefert am Übertragseingang gleich die +1. Diesen Trick benutzen auch echte Rechenwerke.',
    solution: buildSolution({ inputs: [bus('a', 4), bus('b', 4), ...bits('sub')], outputs: [bus('r', 4)] }, (b) => {
      const sp = b.add('SPLIT:4:1', 150, 200);
      const xs = [0, 1, 2, 3].map((i) => b.add('XOR', 280, 110 + i * 80));
      const m = b.add('MERGE:4:1', 410, 210);
      const add = b.add('ADD4', 520, 90);
      b.wire('in:b', 0, sp, 0);
      xs.forEach((x, i) => {
        b.wire(sp, i, x, 0);
        b.wire('in:sub', 0, x, 1);
        b.wire(x, 0, m, i);
      });
      b.wire('in:a', 0, add, 0);
      b.wire(m, 0, add, 1);
      b.wire('in:sub', 0, add, 2);
      b.wire(add, 0, 'out:r', 0);
    }),
  },
  {
    id: 'logic4',
    chapter: 'alu',
    title: 'Bitweise UND und ODER',
    story: [
      'Ein Rechenwerk kann mehr als rechnen. Es verknüpft auch Bits: „bitweise“ heißt, dass Bit 0 mit Bit 0 verknüpft wird, Bit 1 mit Bit 1 und so weiter. Aus 1100 UND 1010 wird 1000.',
      'Damit kann ein Programm später einzelne Bits einer Zahl herausgreifen oder setzen, zum Beispiel für Schalter und Bildpunkte.',
      'Auch hier wählt ein Steuersignal: sel = 0 bedeutet UND, sel = 1 bedeutet ODER.',
    ],
    goal: 'r soll a UND b sein, wenn sel = 0, und a ODER b, wenn sel = 1 (bitweise).',
    inputs: [bus('a', 4), bus('b', 4), ...bits('sel')],
    outputs: [bus('r', 4)],
    spec: { type: 'expr', outputs: { r: 'sel ? (a | b) : (a & b)' } },
    palette: ['AND', 'OR', 'MUX4', 'SPLIT:4:1', 'MERGE:4:1'],
    produces: {
      id: 'LOGIC4',
      name: 'Bitweise Logik',
      symbol: '&|',
      description: 'Verknüpft zwei 4-Bit-Zahlen bitweise mit UND (sel = 0) oder ODER (sel = 1).',
    },
    hint: 'Rechne wieder beides aus und wähle danach. Beginne mit einem einzigen Bitpaar: Welche zwei Gatter braucht es?',
    principle:
      'Bitweise Operationen wirken auf jede Stelle einzeln, ohne Übertrag. Das unterscheidet sie von der Addition.',
    solution: buildSolution({ inputs: [bus('a', 4), bus('b', 4), ...bits('sel')], outputs: [bus('r', 4)] }, (b) => {
      const sa = b.add('SPLIT:4:1', 130, 100);
      const sb = b.add('SPLIT:4:1', 130, 330);
      const ands = [0, 1, 2, 3].map((i) => b.add('AND', 290, 10 + i * 60));
      const ors = [0, 1, 2, 3].map((i) => b.add('OR', 290, 270 + i * 60));
      const ma = b.add('MERGE:4:1', 440, 80);
      const mo = b.add('MERGE:4:1', 440, 330);
      const mux = b.add('MUX4', 590, 200);
      b.wire('in:a', 0, sa, 0);
      b.wire('in:b', 0, sb, 0);
      for (let i = 0; i < 4; i++) {
        b.wire(sa, i, ands[i], 0);
        b.wire(sb, i, ands[i], 1);
        b.wire(sa, i, ors[i], 0);
        b.wire(sb, i, ors[i], 1);
        b.wire(ands[i], 0, ma, i);
        b.wire(ors[i], 0, mo, i);
      }
      b.wire('in:sel', 0, mux, 0);
      b.wire(ma, 0, mux, 1);
      b.wire(mo, 0, mux, 2);
      b.wire(mux, 0, 'out:r', 0);
    }),
  },
  {
    id: 'alu4',
    method: 'decompose',
    chapter: 'alu',
    title: 'Die ALU',
    story: [
      'Jetzt setzt du alles zusammen: die ALU, das Rechenwerk der CPU. Sie bekommt zwei Zahlen x und y und einen Befehlscode op, der bestimmt, was sie tut:',
      '0 = x + y, 1 = x − y, 2 = x UND y, 3 = x ODER y. Zusätzlich meldet sie mit zr, ob das Ergebnis null ist.',
      'Schreibe die vier Befehle binär auf: 00, 01, 10, 11. Welches Bit unterscheidet + von − und UND von ODER? Welches unterscheidet Rechnen von Logik?',
    ],
    goal: 'out soll das Ergebnis der Operation op sein (0: +, 1: −, 2: UND, 3: ODER), zr = 1, wenn out = 0.',
    ...ALU_IO,
    spec: ALU_SPEC,
    palette: ['ADDSUB4', 'LOGIC4', 'MUX4', 'ZERO4', 'SPLIT:2:1'],
    produces: {
      id: 'ALU4',
      name: 'ALU 4 Bit',
      symbol: 'ALU',
      description: 'Rechenwerk: op wählt +, −, UND, ODER. zr meldet, ob das Ergebnis null ist.',
    },
    hint: 'Beide Rechenblöcke haben schon einen Steuereingang, und beide dürfen dasselbe Bit bekommen. Das andere Bit entscheidet, welcher Block zum Ausgang darf.',
    principle:
      'Eine ALU rechnet nicht mit einem Befehl alles, sondern wählt mit Steuerbits aus mehreren fertigen Rechenwegen. Ein Befehlscode ist ein Bündel solcher Steuerbits.',
    solution: alu4Circuit(false),
  },
  {
    id: 'repair-alu',
    method: 'debug',
    cause:
      'Die Logik bekam das falsche Steuerbit (op1 statt op0), und die Null-Erkennung las das Rechenergebnis statt das Ergebnis der Weiche.',
    chapter: 'alu',
    title: 'Die ALU spinnt',
    tag: 'Reparatur',
    story: [
      'Diese ALU sollte wie deine rechnen: 0 = x + y, 1 = x − y, 2 = x UND y, 3 = x ODER y, und zr meldet ein Ergebnis von null.',
      'Addieren und Subtrahieren klappen. Bei anderen Befehlen stimmt etwas nicht. Es sind zwei Fehler, und sie haben nichts miteinander zu tun.',
      'Teste jeden Befehl einzeln, und schau bei jedem auch auf zr.',
    ],
    goal: 'out und zr sollen sich für alle vier Befehle richtig verhalten.',
    ...ALU_IO,
    spec: ALU_SPEC,
    start: brokenCircuit(alu4Circuit(true)),
    palette: ['ADDSUB4', 'LOGIC4', 'MUX4', 'ZERO4', 'SPLIT:2:1'],
    hint: 'Ein Fehler betrifft ein Steuerbit: Welcher Block bekommt welches? Der andere betrifft zr: Von welchem Ergebnis liest die Null-Erkennung?',
    principle:
      'Bei großen Schaltungen prüft man Funktion für Funktion. Was bei allen Befehlen gleich bleibt, ist wahrscheinlich in Ordnung. Der Fehler steckt in dem Teil, den nur die fehlerhaften Fälle benutzen. Mehrere Fehler sucht man einen nach dem anderen.',
    solution: alu4Circuit(false),
  },
  // ---------------------------------------------------------------- Gedächtnis
  {
    id: 'selfhold',
    chapter: 'seq',
    title: 'Einmal an, immer an',
    method: 'trace',
    story: [
      'Bisher hing jeder Ausgang nur davon ab, was gerade an den Eingängen anliegt. Ein Computer muss sich aber etwas merken können.',
      'Fang klein an: Nimm ein einziges OR. An den einen Eingang kommt s. Den anderen verbindest du mit dem Ausgang desselben Gatters.',
      'Bevor du s antippst: Was passiert, wenn du s wieder ausschaltest?',
    ],
    goal: 'Sobald s einmal 1 war, bleibt q für immer 1.',
    inputs: bits('s'),
    outputs: bits('q'),
    spec: {
      type: 'seq',
      steps: [
        step('noch nichts passiert', {}, { q: 0 }),
        step('s an', { s: 1 }, { q: 1 }),
        step('s wieder aus', { s: 0 }, { q: 1 }),
      ],
    },
    palette: ['OR'],
    hint: 'q = s ODER q. Der Ausgang des OR geht an den Ausgang q und zusätzlich zurück an seinen zweiten Eingang.',
    principle:
      'Das OR liest seinen eigenen Ausgang. Ist der einmal 1, hält er sich selbst. Das ist schon Gedächtnis, nur kann man es noch nicht löschen. „Neu beginnen“ entspricht Strom aus.',
    solution: buildSolution({ inputs: bits('s'), outputs: bits('q') }, (b) => {
      const or = b.add('OR', 320, 200);
      b.wire('in:s', 0, or, 0);
      b.wire(or, 0, or, 1);
      b.wire(or, 0, 'out:q', 0);
    }),
  },
  {
    id: 'nextq',
    chapter: 'seq',
    title: 'Was kommt als Nächstes?',
    method: 'cut',
    story: [
      'Jetzt soll man das Gemerkte auch löschen können. Das muss man nicht raten: Trenne die Rückleitung auf.',
      'Der alte Wert von q wird ein ganz normaler Eingang namens „alt“. Die Schaltung beantwortet nur noch eine Frage: Welchen Wert soll q als Nächstes haben?',
      'r = 1 löscht. Sonst gilt: s = 1 setzt. Wird nichts gedrückt, bleibt es beim alten Wert. Diese Aufgabe hat noch kein Gedächtnis, nur eine Wahrheitstabelle.',
    ],
    goal: 'neu = 0, wenn r = 1. Sonst neu = 1, wenn s = 1 oder alt = 1.',
    inputs: bits('s', 'r', 'alt'),
    outputs: bits('neu'),
    spec: { type: 'expr', outputs: { neu: '!r & (s | alt)' } },
    palette: ['NOT', 'AND', 'OR'],
    hint: 'Halte r fest: Bei r = 1 ist neu immer 0. Bei r = 0 ist neu = s ODER alt. Beides zusammen: (s ODER alt) UND NICHT r.',
    principle:
      'Jede Speicherschaltung besteht aus zwei Teilen: einer gewöhnlichen Schaltung, die aus Eingängen und altem Wert den neuen Wert berechnet, und einer Leitung, die ihn zurückführt. Den ersten Teil kannst du schon bauen.',
    solution: buildSolution({ inputs: bits('s', 'r', 'alt'), outputs: bits('neu') }, (b) => {
      const or = b.add('OR', 260, 160);
      const not = b.add('NOT', 260, 340);
      const and = b.add('AND', 460, 240);
      b.wire('in:s', 0, or, 0);
      b.wire('in:alt', 0, or, 1);
      b.wire('in:r', 0, not, 0);
      b.wire(or, 0, and, 0);
      b.wire(not, 0, and, 1);
      b.wire(and, 0, 'out:neu', 0);
    }),
  },
  {
    id: 'latch',
    chapter: 'seq',
    title: 'Eine Schaltung, die sich erinnert',
    method: 'cut',
    story: [
      'Baue die Schaltung aus „Was kommt als Nächstes?“ noch einmal. Nur gibt es den Eingang „alt“ jetzt nicht mehr.',
      'Frag dich: Woher bekommt sie den alten Wert? Schließe die aufgetrennte Leitung wieder.',
      'Probiere deine Schaltung mit den Schaltern aus und sieh dir unten den Zeitverlauf an.',
    ],
    goal: 's setzt q auf 1, r setzt q auf 0. Sind beide 0, bleibt q, wie es war.',
    ...LATCH_IO,
    spec: {
      type: 'seq',
      steps: [
        step('s an', { s: 1 }, { q: 1 }),
        step('s wieder aus', { s: 0 }, { q: 1 }),
        step('r an', { r: 1 }, { q: 0 }),
        step('r wieder aus', { r: 0 }, { q: 0 }),
        step('s noch einmal an', { s: 1 }, { q: 1 }),
        step('s wieder aus', { s: 0 }, { q: 1 }),
      ],
    },
    prediction: {
      question: 'Beide Schalter sind jetzt aus. Kann man am Ausgang sehen, welcher zuletzt an war?',
      choices: ['ja', 'nein'],
      correct: 0,
      explain:
        'Genau das ist Gedächtnis: Bei gleichen Eingängen kann der Ausgang verschieden sein, je nach Vorgeschichte.',
    },
    palette: ['NAND', 'NOT', 'AND', 'OR'],
    hint: '„alt“ ist nichts anderes als q selbst. Führe den Ausgang des AND zurück an den Eingang des OR, an dem vorher „alt“ hing.',
    principle:
      'Diese Zelle mit zwei stabilen Zuständen heißt Latch und ist der kleinste Speicher. Formt man sie mit De Morgan um, bleiben zwei NAND übrig, die sich gegenseitig festhalten.',
    solution: buildSolution(LATCH_IO, (b) => {
      const or = b.add('OR', 260, 160);
      const not = b.add('NOT', 260, 340);
      const and = b.add('AND', 460, 240);
      b.wire('in:s', 0, or, 0);
      b.wire(and, 0, or, 1);
      b.wire('in:r', 0, not, 0);
      b.wire(or, 0, and, 0);
      b.wire(not, 0, and, 1);
      b.wire(and, 0, 'out:q', 0);
    }),
  },
  {
    id: 'dlatch',
    chapter: 'seq',
    title: 'Merken auf Befehl',
    method: 'cut',
    story: [
      'Mit s und r braucht man zwei Befehle. Praktischer ist: ein Draht d für den Wert und ein Draht en, der sagt, ob er übernommen wird.',
      'Geh wieder genauso vor und stell dir die Rückleitung aufgetrennt vor: Welchen Wert soll q als Nächstes haben, wenn en = 1 ist? Und welchen, wenn en = 0 ist?',
      'Hast du die Antwort, such den Baustein, der genau das tut. Dann schließe die Leitung.',
    ],
    goal: 'en = 1: q = d. en = 0: q bleibt, wie es war.',
    inputs: bits('d', 'en'),
    outputs: bits('q'),
    spec: {
      type: 'seq',
      steps: [
        step('en an', { en: 1 }, { q: 0 }),
        step('d an', { d: 1 }, { q: 1 }),
        step('d aus', { d: 0 }, { q: 0 }),
        step('d an', { d: 1 }, { q: 1 }),
        step('en aus', { en: 0 }, { q: 1 }),
        step('d aus, q merkt sich 1', { d: 0 }, { q: 1 }),
        step('en an', { en: 1 }, { q: 0 }),
        step('en aus', { en: 0 }, { q: 0 }),
        step('d an, q merkt sich 0', { d: 1 }, { q: 0 }),
      ],
    },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'MUX'],
    hint: 'en = 1: neu = d. en = 0: neu = alt. Etwas, das zwischen zwei Werten wählt, ist eine Weiche (MUX).',
    principle:
      'Halten heißt: sich selbst wieder wählen. Eine Weiche, deren Ausgang an einen ihrer Eingänge zurückführt, ist ein D-Latch: ein Datenbit und eine Freigabe.',
    solution: buildSolution({ inputs: bits('d', 'en'), outputs: bits('q') }, (b) => {
      const mux = b.add('MUX', 320, 220);
      b.wire('in:en', 0, mux, 0);
      b.wire(mux, 0, mux, 1);
      b.wire('in:d', 0, mux, 2);
      b.wire(mux, 0, 'out:q', 0);
    }),
  },
  {
    id: 'flipflop',
    chapter: 'seq',
    title: 'Im Takt',
    method: 'trace',
    story: [
      'Ein Computer arbeitet im Takt. Der Takt clk ist ein Signal, das immer wieder von 0 auf 1 springt. Mit „Takt“ oben gibst du einen Impuls.',
      'Das D-Flip-Flop ist eine Speicherzelle, die nur in dem Augenblick hinschaut, in dem clk von 0 auf 1 springt. Dann übernimmt q den Wert von d. Dazwischen ist es blind.',
      'Baue damit ein Blinklicht: Bei jedem Takt soll q umschalten.',
    ],
    goal: 'q wechselt bei jedem Takt: 1, 0, 1, 0, …',
    inputs: bits('clk'),
    outputs: bits('q'),
    spec: {
      type: 'seq',
      steps: [
        step('1. Takt', {}, { q: 1 }, true),
        step('2. Takt', {}, { q: 0 }, true),
        step('3. Takt', {}, { q: 1 }, true),
        step('4. Takt', {}, { q: 0 }, true),
      ],
    },
    prediction: {
      question: 'Warum flackert die Schaltung nicht wild, obwohl der Ausgang auf den eigenen Eingang wirkt?',
      choices: ['Weil das Flip-Flop nur beim Taktsprung übernimmt', 'Weil NOT sehr langsam ist'],
      correct: 0,
      explain:
        'Zwischen zwei Takten darf sich d ändern, ohne dass etwas passiert. So macht jeder Takt genau einen Schritt.',
    },
    palette: ['DFF', 'NOT'],
    hint: 'Was soll das Flip-Flop beim nächsten Takt übernehmen, wenn gerade q = 0 ist? Und wenn q = 1 ist?',
    principle:
      'Ein Flip-Flop trennt „jetzt“ von „nach dem nächsten Takt“. Die Schaltung davor berechnet in Ruhe den nächsten Zustand, der Takt übernimmt ihn. So arbeitet jede CPU.',
    solution: buildSolution({ inputs: bits('clk'), outputs: bits('q') }, (b) => {
      const ff = b.add('DFF', 370, 250);
      const n = b.add('NOT', 250, 140);
      b.wire(ff, 0, n, 0);
      b.wire(n, 0, ff, 0);
      b.wire('in:clk', 0, ff, 1);
      b.wire(ff, 0, 'out:q', 0);
    }),
  },
  {
    id: 'bit',
    chapter: 'seq',
    title: 'Ein Bit Speicher',
    method: 'decompose',
    story: [
      'Ein Flip-Flop übernimmt bei jedem Takt. Ein Speicher soll aber nur dann schreiben, wenn man es ihm sagt: mit we („write enable“, Schreiben erlaubt).',
      'Überlege: Was muss beim nächsten Takt ins Flip-Flop, wenn we = 0 ist?',
    ],
    goal: 'Beim Takt: Ist we = 1, übernimmt q den Wert von d. Ist we = 0, bleibt q.',
    ...BIT_IO,
    spec: {
      type: 'seq',
      steps: [
        step('d an, nicht schreiben', { d: 1 }, { q: 0 }, true),
        step('we an, noch kein Takt', { we: 1 }, { q: 0 }),
        step('Takt: schreiben', {}, { q: 1 }, true),
        step('we aus, d aus', { we: 0, d: 0 }, { q: 1 }, true),
        step('noch ein Takt', {}, { q: 1 }, true),
        step('we an: 0 schreiben', { we: 1 }, { q: 0 }, true),
      ],
    },
    produces: { id: 'BIT', name: '1-Bit-Speicher', symbol: 'Bit', description: 'Schreibt d beim Takt, wenn we = 1.' },
    palette: ['DFF', 'MUX', 'AND', 'OR', 'NOT'],
    hint: 'Das Flip-Flop übernimmt immer. Also muss du ihm vorher das Richtige anbieten: entweder den neuen Wert oder seinen eigenen alten. Welcher Baustein wählt aus?',
    principle:
      'Die Weiche vor dem Flip-Flop wählt zwischen „alt“ und „neu“. Man könnte auch den Takt sperren, aber echte Schaltungen lassen den Takt lieber unangetastet, weil sonst leicht ungewollte Impulse entstehen.',
    solution: buildSolution(BIT_IO, (b) => {
      const mux = b.add('MUX', 260, 220);
      const ff = b.add('DFF', 430, 240);
      b.wire('in:we', 0, mux, 0);
      b.wire(ff, 0, mux, 1);
      b.wire('in:d', 0, mux, 2);
      b.wire(mux, 0, ff, 0);
      b.wire('in:clk', 0, ff, 1);
      b.wire(ff, 0, 'out:q', 0);
    }),
  },
  {
    id: 'reg4',
    chapter: 'seq',
    title: '4-Bit-Register',
    method: 'decompose',
    story: [
      'Ein Register merkt sich eine ganze Zahl. In einer CPU liegen darin die Werte, mit denen gerade gerechnet wird.',
      'Du hast schon den Speicher für ein Bit. Was haben vier davon gemeinsam, und was nicht?',
    ],
    goal: 'Beim Takt mit we = 1 übernimmt q die Zahl d, sonst bleibt q.',
    ...REG_IO,
    spec: {
      type: 'seq',
      steps: [
        step('9 anlegen und schreiben', { d: 9, we: 1 }, { q: 9 }, true),
        step('d = 5, noch kein Takt', { d: 5 }, { q: 9 }),
        step('nicht schreiben', { we: 0 }, { q: 9 }, true),
        step('5 schreiben', { we: 1 }, { q: 5 }, true),
        step('10 schreiben', { d: 10 }, { q: 10 }, true),
        step('halten', { we: 0, d: 0 }, { q: 10 }, true),
      ],
    },
    produces: {
      id: 'REG4',
      name: '4-Bit-Register',
      symbol: 'R4',
      description: 'Merkt sich 4 Bit; schreibt beim Takt, wenn we = 1.',
    },
    palette: ['BIT', 'SPLIT:4:1', 'MERGE:4:1'],
    hint: 'Jedes Bit bekommt seine eigene Zelle. Die Datenleitung wird zerlegt, we und clk gehen an alle.',
    principle:
      'Ein Register ist nichts als mehrere 1-Bit-Speicher mit gemeinsamer Freigabe und gemeinsamem Takt. Alle Bits wechseln im selben Augenblick.',
    solution: buildSolution(REG_IO, (b) => {
      const sp = b.add('SPLIT:4:1', 170, 180);
      const cells = [0, 1, 2, 3].map((i) => b.add('BIT', 340, 60 + i * 110));
      const m = b.add('MERGE:4:1', 510, 220);
      b.wire('in:d', 0, sp, 0);
      cells.forEach((c, i) => {
        b.wire(sp, i, c, 0);
        b.wire('in:we', 0, c, 1);
        b.wire('in:clk', 0, c, 2);
        b.wire(c, 0, m, i);
      });
      b.wire(m, 0, 'out:q', 0);
    }),
  },
  {
    id: 'counter',
    chapter: 'seq',
    title: 'Der Zähler',
    method: 'trace',
    story: [
      'Jetzt kommt alles zusammen: rechnen und merken. Ein Zähler erhöht bei jedem Takt seine Zahl um 1. So weiß eine CPU später, welcher Befehl als Nächstes dran ist.',
      'Mit reset = 1 soll er beim nächsten Takt wieder bei 0 anfangen. Wenn er fertig ist, drücke oben „Laufen“ und sieh ihm zu.',
    ],
    goal: 'Jeder Takt erhöht n um 1. Mit reset = 1 wird n beim Takt 0.',
    ...COUNT_IO,
    spec: COUNT_SPEC,
    palette: ['REG4', 'ADD4', 'MUX4', 'CONST'],
    hint: 'Das Register hält die Zahl. Was rechnet aus, was als Nächstes hinein soll? Und wer entscheidet zwischen „weiterzählen“ und „null“?',
    principle:
      'Zustand, Rechnen, Takt: Das Register liefert die alte Zahl, die Schaltung berechnet die neue, der Takt übernimmt sie. Nach 15 kommt wieder 0. Eine CPU ist im Kern eine große Fassung genau dieses Kreises.',
    solution: counterCircuit(false),
  },
  {
    id: 'repair-counter',
    chapter: 'seq',
    title: 'Der Zähler steht',
    tag: 'Reparatur',
    method: 'debug',
    cause: 'Der Addierer bekam keine 1, und an der Weiche waren „weiterzählen“ und „null“ vertauscht.',
    story: [
      'Dieser Zähler sollte zählen, bleibt aber bei 0 stehen. Es stecken zwei Fehler darin.',
      'Gib ein paar Takte, mit und ohne reset, und lies im Zeitverlauf mit. Sieh in der Signalansicht nach, was beim Register ankommt.',
    ],
    goal: 'Jeder Takt erhöht n um 1. Mit reset = 1 wird n beim Takt 0.',
    ...COUNT_IO,
    spec: COUNT_SPEC,
    start: brokenCircuit(counterCircuit(true)),
    palette: ['REG4', 'ADD4', 'MUX4', 'CONST'],
    hint: 'Halbiere den Kreis: Was steht am Eingang des Registers? Ist schon der Ausgang des Addierers falsch, oder erst der der Weiche?',
    principle:
      'In einem Kreis mit Gedächtnis kann man nicht einfach dem Signal folgen, denn es beißt sich in den Schwanz. Man schneidet in Gedanken am Register auf: Stimmt für den jetzigen Zustand, was als nächster angeboten wird?',
    solution: counterCircuit(false),
  },
];

export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
