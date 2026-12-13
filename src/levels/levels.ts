import type { Spec } from '../engine/validate';
import { bits, bus, type Circuit, type Port } from '../engine/types';
import { buildSolution } from './builder';

export interface Level {
  id: string;
  chapter: string;
  title: string;
  /** Kleines Etikett auf der Aufgabenkarte, z. B. "Reparatur". */
  tag?: string;
  /** Zusatzaufgabe: blockiert die folgenden Aufgaben nicht. */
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
  produces?: { id: string; name: string; symbol?: string; description: string };
  /** Nach dem Lösen wird ein fertiger Grundbaustein vorgestellt, den der Spieler gerade selbst nachgebaut hat. */
  unlocks?: { name: string; text: string };
  /** Startschaltung, wenn die Aufgabe nicht bei null beginnt (Reparaturaufgaben). */
  start?: Circuit;
  /** Höchstzahl an NAND-Gattern (Optimierungsaufgaben). */
  maxNand?: number;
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
  { id: 'seq', title: 'Sequenzielle Logik', subtitle: 'Flip-Flops, Takt und Register', comingSoon: true },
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
    hint: 'Quelle → Relais 1 → Relais 2 → Lampe. Die Spule von Relais 1 hängt an a, die von Relais 2 an b.',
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
    hint: 'Die Quelle speist zwei Relais, eines mit Spule a, eines mit Spule b. Ihre Ausgänge laufen in die Zusammenführung, die zur Lampe führt.',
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
    hint: 'Quelle → Öffner → Lampe. Die Spule des Öffners hängt am Schalter.',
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
      'Überlege: Wann ist der Weg offen, wenn zwei Öffner nebeneinander (parallel) liegen?',
      'Das NAND ist ein besonderer Baustein: Aus ihm kann man alle anderen Gatter bauen. Wenn du es aus Relais gebaut hast, bekommst du es als fertigen Baustein – und baust ab jetzt alles andere daraus.',
    ],
    goal: 'Die Lampe soll leuchten, außer wenn beide Schalter a und b eingeschaltet sind.',
    ...io2,
    spec: { type: 'expr', outputs: { out: '~(a & b)' } },
    palette: ['VCC', 'RELAY', 'RELAY_NC', 'JOIN'],
    unlocks: {
      name: 'NAND',
      text: 'Ab jetzt steht dir das NAND als fertiger Baustein zur Verfügung. Doppelklicke später darauf, um sein Relais-Innenleben zu sehen.',
    },
    hint: 'Zwei Öffner parallel: Der Strom kommt an, sobald a aus ist ODER b aus ist. Beide Öffner bekommen Strom von der Quelle.',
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

  // ---------------------------------------------------------------- Logikgatter
  {
    id: 'not',
    chapter: 'gates',
    title: 'NOT – der Umkehrer',
    story: [
      'Dein erstes Gatter aus dem fertigen NAND: NOT kehrt ein Signal um. Aus 0 wird 1, aus 1 wird 0.',
      'Du hast nur ein NAND zur Verfügung. Ein Ausgang darf mit mehreren Eingängen verbunden werden.',
      'Wenn deine Schaltung alle Tests besteht, wird sie zu einem neuen Baustein „NOT“ in deiner Bibliothek.',
    ],
    goal: 'out soll immer das Gegenteil von in sein.',
    inputs: bits('in'),
    outputs: bits('out'),
    spec: { type: 'expr', outputs: { out: '~in' } },
    palette: ['NAND'],
    produces: { id: 'NOT', name: 'NOT', symbol: '1', description: 'Kehrt das Signal um.' },
    hint: 'Führe das Signal in auf beide Eingänge desselben NAND.',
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
    hint: 'Kehre zuerst beide Eingänge mit je einem NOT um und führe sie dann in ein NAND.',
    principle:
      'De Morgan: a ODER b = NICHT(NICHT a UND NICHT b). Ein NAND mit umgekehrten Eingängen ist also ein OR. Genau so hast du es vorhin mit den Öffnern gebaut.',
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
    palette: ['NAND', 'NOT', 'AND', 'OR'],
    produces: { id: 'XOR', name: 'XOR', symbol: '=1', description: 'Liefert 1, wenn die Eingänge verschieden sind.' },
    hint: 'Kombiniere zwei Bedingungen mit AND: „mindestens einer ist 1“ (OR) und „nicht beide sind 1“ (NAND).',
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
    id: 'xor4',
    chapter: 'gates',
    title: 'Sparsames XOR',
    tag: 'Optimieren',
    optional: true,
    story: [
      'Dein XOR aus der letzten Aufgabe braucht insgesamt 6 NAND-Gatter. Schaltungsbauer sparen gern: Weniger Gatter bedeuten weniger Platz, weniger Strom und eine schnellere Schaltung.',
      'Es geht mit nur 4 NAND-Gattern. Die Kunst: Ein Zwischenergebnis darf mehrfach verwendet werden.',
      'Das ist eine Zusatzaufgabe. Du kannst sie überspringen und später zurückkommen.',
    ],
    goal: 'Baue ein XOR aus höchstens 4 NAND-Gattern.',
    ...io2,
    spec: { type: 'expr', outputs: { out: 'a ^ b' } },
    maxNand: 4,
    palette: ['NAND'],
    hint: 'Beginne mit x = NAND(a, b). Dieses x geht noch zweimal weiter: in NAND(a, x) und in NAND(b, x). Ein letztes NAND führt diese beiden zusammen.',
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
      description: 'Wählt aus: Ist a = 1, kommt b heraus, sonst c.',
    },
    hint: 'Schau, was passiert, wenn a = 0 ist, und was, wenn a = 1 ist. Welcher der beiden anderen Eingänge kommt jeweils heraus?',
    principle:
      'Ein Multiplexer (MUX) ist eine Weiche: Ein Steuersignal (hier a) wählt, welcher von zwei Eingängen durchgelassen wird. out = (a UND b) ODER (NICHT a UND c).',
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

  // ---------------------------------------------------------------- Binärzahlen
  {
    id: 'bits-lamps',
    chapter: 'binary',
    title: 'Bits sichtbar machen',
    story: [
      'Ein einzelnes Bit kennt nur 0 und 1. Mit mehreren Bits kannst du größere Zahlen darstellen – so wie du im Dezimalsystem mit Ziffern an Stellen Zahlen schreibst. Dort ist jede Stelle zehnmal so viel wert wie die rechts davon: 1, 10, 100, …',
      'Im Binärsystem ist jede Stelle doppelt so viel wert: 1, 2, 4, 8, … Die Binärzahl 1011 bedeutet also 8 + 0 + 2 + 1 = 11. Mit 4 Bit passen die Zahlen von 0 bis 15 hinein.',
      'Links ist ein Zahlen-Schalter n mit 4 Bit. Klicke rechts im Schalter für +1, links für −1, und beobachte: Dezimal 5 ist binär 0101. Zerlege den Bus mit einem Teiler und zeige jedes Bit auf einer eigenen Lampe an: b0 hat den Wert 1, b1 den Wert 2, b2 den Wert 4 und b3 den Wert 8.',
    ],
    goal: 'Zeige die vier Bits von n auf den Lampen b0 bis b3. b0 ist das niederwertigste Bit (Wert 1).',
    inputs: [bus('n', 4)],
    outputs: bits('b0', 'b1', 'b2', 'b3'),
    spec: {
      type: 'expr',
      outputs: { b0: 'n & 1', b1: '(n >> 1) & 1', b2: '(n >> 2) & 1', b3: '(n >> 3) & 1' },
    },
    palette: ['SPLIT:4:1'],
    hint: 'Ein Teiler hat einen Eingang für den Bus und einen Ausgang pro Bit. Verbinde Ausgang b0 mit der Lampe b0 usw.',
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
      'Schalte b0 und b3 ein. Welche Zahl kommt heraus? Rechne nach: 8 + 1 = 9.',
    ],
    goal: 'n soll die Zahl sein, die die Schalter b0 (Wert 1), b1 (2), b2 (4) und b3 (8) darstellen.',
    inputs: bits('b0', 'b1', 'b2', 'b3'),
    outputs: [bus('n', 4)],
    spec: { type: 'expr', outputs: { n: 'b0 + 2*b1 + 4*b2 + 8*b3' } },
    palette: ['MERGE:4:1'],
    hint: 'Der Bündler hat vier Eingänge b0 bis b3 und einen Bus-Ausgang. Verbinde Schalter b0 mit Eingang b0 usw.',
    principle: 'Der Wert einer Binärzahl ist die Summe der Wertigkeiten aller eingeschalteten Bits.',
    solution: buildSolution({ inputs: bits('b0', 'b1', 'b2', 'b3'), outputs: [bus('n', 4)] }, (b) => {
      const m = b.add('MERGE:4:1', 330, 200);
      for (let i = 0; i < 4; i++) b.wire(`in:b${i}`, 0, m, i);
      b.wire(m, 0, 'out:n', 0);
    }),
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
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR'],
    produces: { id: 'HA', name: 'Halbaddierer', symbol: 'HA', description: 'Addiert zwei Bits zu Summe und Übertrag.' },
    hint: 'sum ist genau die Wahrheitstabelle von XOR, carry die von AND. Beide Gatter bekommen a und b.',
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
    hint: 'Ein Halbaddierer addiert a und b. Ein zweiter addiert dessen Summe und c. Die beiden Überträge verknüpfst du mit OR.',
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
    chapter: 'arith',
    title: '4-Bit-Addierer',
    story: [
      'Jetzt wird es ernst: Dein Computer soll zwei Zahlen von 0 bis 15 addieren. Jede Zahl besteht aus 4 Bit und läuft über eine dicke Leitung, einen Bus. Der Schalter a zeigt die Zahl als Dezimalwert; klicke links für −1 und rechts für +1.',
      'Mit einem Teiler zerlegst du den Bus in einzelne Bits (b0 ist das niederwertigste mit Wert 1, b3 das höchstwertige mit Wert 8), mit einem Bündler fügst du Bits wieder zu einem Bus zusammen.',
      'Reihe vier Volladdierer hintereinander: Der Übertrag jeder Stelle wird an die nächste weitergereicht – genau wie beim schriftlichen Addieren. Ein unverbundener Eingang hat immer den Wert 0.',
    ],
    goal: 'Berechne s = a + b + cin. cout ist der Übertrag aus der obersten Stelle (Wert 16).',
    ...ADD4_IO,
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 4' } },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'HA', 'FA', 'SPLIT:4:1', 'MERGE:4:1'],
    produces: {
      id: 'ADD4',
      name: '4-Bit-Addierer',
      symbol: '+4',
      description: 'Addiert zwei 4-Bit-Zahlen mit Übertrag.',
    },
    hint: 'Teile a und b in je 4 Bits. Volladdierer i bekommt ai und bi. Sein carry geht in den Eingang c des Volladdierers i+1; beim ersten kommt c aus cin. Die vier Summenbits fügst du mit einem Bündler wieder zu s zusammen.',
    principle:
      'Ripple-Carry-Addierer: Wie beim schriftlichen Addieren wird Stelle für Stelle addiert und der Übertrag weitergereicht. Ein Bus ist nur eine praktische Bündelung von Einzelleitungen.',
    solution: add4Circuit(false),
  },
  {
    id: 'repair-add4',
    chapter: 'arith',
    title: 'Der Addierer rechnet falsch',
    tag: 'Reparatur',
    optional: true,
    story: [
      'Jemand hat einen 4-Bit-Addierer verdrahtet, aber er rechnet manchmal falsch. Kleine Zahlen gehen, bei anderen kommt Unsinn heraus.',
      'Fehlersuche ist eine der wichtigsten Fähigkeiten beim Bauen von Computern. Finde heraus, bei welchen Zahlen es schiefgeht, und überlege, welche Stelle des Addierers dafür zuständig ist. Es sind zwei Fehler.',
      'Das ist eine Zusatzaufgabe. Du kannst sie überspringen und später zurückkommen.',
    ],
    goal: 'Repariere den Addierer, sodass er s = a + b + cin richtig berechnet. Du musst nur Leitungen ändern.',
    ...ADD4_IO,
    spec: { type: 'expr', outputs: { s: 'a + b + cin', cout: '(a + b + cin) >> 4' } },
    start: add4Circuit(true),
    palette: ['FA', 'SPLIT:4:1', 'MERGE:4:1'],
    hint: 'Probiere 3 + 1 und 7 + 1. Bei welchem Volladdierer geht der Übertrag verloren? Offene Eingänge werden dir bei der Hilfe rot markiert. Prüfe außerdem, ob die Summenbits an der richtigen Stelle im Bündler ankommen.',
    principle:
      'Beim Debuggen grenzt man den Fehler ein: Welche Eingaben sind falsch, welche richtig? Daraus ergibt sich, welcher Teil der Schaltung beteiligt ist.',
    solution: add4Circuit(false),
  },
  {
    id: 'add16',
    chapter: 'arith',
    title: '16-Bit-Addierer',
    story: [
      'Dein 4-Bit-Addierer ist jetzt ein Baustein. Vier davon hintereinander ergeben einen Addierer für Zahlen bis 65535 – ohne dass du eine einzige weitere Gatter-Verbindung ziehen musst.',
      'Ein Teiler 16→4×4 zerlegt einen 16-Bit-Bus in vier 4-Bit-Teile. Der Übertrag wandert von einem 4-Bit-Addierer zum nächsten.',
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
    hint: 'Teile a und b mit je einem Teiler 16→4×4. Der 4-Bit-Addierer i bekommt die Teile pi. Sein cout geht in den cin des nächsten. Die Summen fügt ein Bündler 4×4→16 zusammen.',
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
      'Beispiel mit 4 Bit: Die 3 ist 0011. Umgekehrt ergibt das 1100, plus 1 ist 1101. Das ist −3, denn 3 + (−3) = 0011 + 1101 = 10000, und die oberste 1 fällt weg, weil nur 4 Bit Platz sind.',
      'So kann derselbe Addierer auch subtrahieren: a − b = a + (−b). Dazu brauchst du keine neue Schaltung, nur einen Umkehrer davor.',
    ],
    goal: 'Berechne neg = −a im Zweierkomplement mit 4 Bit (neg = (16 − a) mod 16).',
    inputs: [bus('a', 4)],
    outputs: [bus('neg', 4)],
    spec: { type: 'expr', outputs: { neg: '-a' } },
    palette: ['NOT', 'ADD4', 'SPLIT:4:1', 'MERGE:4:1', 'CONST'],
    produces: {
      id: 'NEG4',
      name: 'Negierer 4 Bit',
      symbol: '−a',
      description: 'Bildet das Zweierkomplement einer 4-Bit-Zahl.',
    },
    hint: 'Teile a in Bits, kehre jedes Bit mit NOT um, bündle sie wieder und führe sie in den 4-Bit-Addierer. Die +1 bekommst du, indem du am Eingang cin eine Konstante 1 anschließt. Der Eingang b bleibt offen (= 0).',
    principle:
      'Zweierkomplement: −a = (NICHT a) + 1. Rechnet man mit einer festen Bitzahl, ist −a dasselbe wie 2ⁿ − a.',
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
      'Ein Rechenwerk kann viele Dinge: addieren, subtrahieren, vergleichen. Aber nicht alles gleichzeitig. Es braucht eine Möglichkeit, sich für eines zu entscheiden. Dafür dient die Weiche aus dem Rätsel, der Multiplexer.',
      'Sie schaltet bisher nur ein einzelnes Bit. Zahlen haben aber 4 Bit. Setze für jedes Bit eine eigene Weiche ein, alle mit demselben Steuersignal.',
      'So entsteht ein Baustein, der sich zwischen zwei ganzen Zahlen entscheidet: Ist sel = 0, kommt a heraus, bei sel = 1 kommt b heraus.',
    ],
    goal: 'out soll a sein, wenn sel = 0, und b, wenn sel = 1.',
    inputs: [...bits('sel'), bus('a', 4), bus('b', 4)],
    outputs: [bus('out', 4)],
    spec: { type: 'expr', outputs: { out: 'sel ? b : a' } },
    palette: ['MUX', 'SPLIT:4:1', 'MERGE:4:1'],
    produces: {
      id: 'MUX4',
      name: 'Multiplexer 4 Bit',
      symbol: 'MUX4',
      description: 'Wählt zwischen zwei 4-Bit-Zahlen: sel = 0 → a, sel = 1 → b.',
    },
    hint: 'Teile a und b in je 4 Bits. Jede der vier Weichen bekommt sel an den Steuereingang (a), das Bit von b an Eingang b und das Bit von a an Eingang c. Die vier Ergebnisse bündelst du wieder.',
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
        b.wire(sb, i, x, 1);
        b.wire(sa, i, x, 2);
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
    hint: 'Teile a in Bits. Mit OR findest du heraus, ob mindestens ein Bit 1 ist. Das Gegenteil davon bedeutet: alle sind 0.',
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
      'Jetzt zahlt sich das Zweierkomplement aus. a − b ist dasselbe wie a + (−b). Du hast beides schon als fertige Bausteine: den Negierer und den Addierer.',
      'Dein Computer braucht für das Subtrahieren keine neue Rechenschaltung, nur eine geschickte Verschaltung.',
    ],
    goal: 'd soll a − b sein (4 Bit, im Zweierkomplement).',
    inputs: [bus('a', 4), bus('b', 4)],
    outputs: [bus('d', 4)],
    spec: { type: 'expr', outputs: { d: 'a - b' } },
    palette: ['NEG4', 'ADD4'],
    produces: { id: 'SUB4', name: 'Subtrahierer 4 Bit', symbol: '−4', description: 'Berechnet a − b mit 4 Bit.' },
    hint: 'Bilde zuerst −b mit dem Negierer. Dann addierst du a und −b mit dem 4-Bit-Addierer. Der Übertragseingang bleibt offen.',
    principle: 'Subtraktion ist Addition mit der Gegenzahl: a − b = a + (−b).',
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
    id: 'addsub4',
    chapter: 'alu',
    title: 'Addieren oder Subtrahieren',
    story: [
      'Ein Rechenwerk bekommt ein Steuersignal und entscheidet damit, welche Rechnung es ausführt. Das ist der erste Schritt zur ALU („Arithmetic Logic Unit“, Rechenwerk).',
      'Du hast zwei Rechenwege und eine Weiche. Das Steuersignal sub wählt: 0 bedeutet addieren, 1 bedeutet subtrahieren.',
    ],
    goal: 'r soll a + b sein, wenn sub = 0, und a − b, wenn sub = 1.',
    inputs: [bus('a', 4), bus('b', 4), ...bits('sub')],
    outputs: [bus('r', 4)],
    spec: { type: 'expr', outputs: { r: 'sub ? a - b : a + b' } },
    palette: ['ADD4', 'SUB4', 'MUX4'],
    produces: {
      id: 'ADDSUB4',
      name: 'Addierer/Subtrahierer',
      symbol: '±4',
      description: 'Addiert oder subtrahiert, je nach Steuersignal sub.',
    },
    hint: 'Rechne beides parallel: a + b im Addierer, a − b im Subtrahierer. Die Weiche (MUX4) wählt mit sub das richtige Ergebnis aus.',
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
    hint: 'Teile a und b in Bits. Vier AND und vier OR verknüpfen jedes Bitpaar. Bündle die Ergebnisse zu zwei Zahlen und lass die Weiche mit sel eine davon wählen.',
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
    chapter: 'alu',
    title: 'Die ALU',
    story: [
      'Jetzt setzt du alles zusammen: die ALU, das Rechenwerk der CPU. Sie bekommt zwei Zahlen x und y und einen Befehlscode op, der bestimmt, was sie tut:',
      '0 = x + y, 1 = x − y, 2 = x UND y, 3 = x ODER y. Zusätzlich meldet sie mit zr, ob das Ergebnis null ist.',
      'Der Befehlscode ist eine 2-Bit-Zahl. Mit einem Teiler zerlegst du ihn in zwei Steuerbits: Bit 0 wählt innerhalb einer Gruppe (addieren/subtrahieren bzw. UND/ODER), Bit 1 wählt die Gruppe.',
    ],
    goal: 'out soll das Ergebnis der Operation op sein (0: +, 1: −, 2: UND, 3: ODER), zr = 1, wenn out = 0.',
    inputs: [bus('x', 4), bus('y', 4), bus('op', 2)],
    outputs: [bus('out', 4), ...bits('zr')],
    spec: {
      type: 'expr',
      outputs: {
        out: '(op == 0 ? (x + y) & 15 : (op == 1 ? (x - y) & 15 : (op == 2 ? (x & y) : (x | y))))',
        zr: '(op == 0 ? (x + y) & 15 : (op == 1 ? (x - y) & 15 : (op == 2 ? (x & y) : (x | y)))) == 0',
      },
    },
    palette: ['ADDSUB4', 'LOGIC4', 'MUX4', 'ZERO4', 'SPLIT:2:1'],
    produces: {
      id: 'ALU4',
      name: 'ALU 4 Bit',
      symbol: 'ALU',
      description: 'Rechenwerk: op wählt +, −, UND, ODER. zr meldet, ob das Ergebnis null ist.',
    },
    hint: 'Teile op in op0 und op1. op0 geht als sub an den Addierer/Subtrahierer und als sel an die Bitweise Logik. Die Weiche mit op1 wählt zwischen beiden Ergebnissen. Die Null-Erkennung schaut auf das Ergebnis dieser Weiche.',
    principle:
      'Eine ALU rechnet nicht mit einem Befehl alles, sondern wählt mit Steuerbits aus mehreren fertigen Rechenwegen. Ein Befehlscode ist ein Bündel solcher Steuerbits.',
    solution: buildSolution(
      { inputs: [bus('x', 4), bus('y', 4), bus('op', 2)], outputs: [bus('out', 4), ...bits('zr')] },
      (b) => {
        const sp = b.add('SPLIT:2:1', 130, 380);
        const ar = b.add('ADDSUB4', 300, 60);
        const lg = b.add('LOGIC4', 300, 240);
        const mux = b.add('MUX4', 480, 160);
        const z = b.add('ZERO4', 620, 330);
        b.wire('in:op', 0, sp, 0);
        b.wire('in:x', 0, ar, 0);
        b.wire('in:y', 0, ar, 1);
        b.wire(sp, 0, ar, 2);
        b.wire('in:x', 0, lg, 0);
        b.wire('in:y', 0, lg, 1);
        b.wire(sp, 0, lg, 2);
        b.wire(sp, 1, mux, 0);
        b.wire(ar, 0, mux, 1);
        b.wire(lg, 0, mux, 2);
        b.wire(mux, 0, 'out:out', 0);
        b.wire(mux, 0, z, 0);
        b.wire(z, 0, 'out:zr', 0);
      },
    ),
  },
];

export const levelById = (id: string) => LEVELS.find((l) => l.id === id);

/** Eine Aufgabe ist freigeschaltet, wenn alle vorherigen Pflichtaufgaben gelöst sind. */
export function isLevelUnlocked(index: number, completed: string[]): boolean {
  return LEVELS.slice(0, index).every((l) => l.optional || completed.includes(l.id));
}
