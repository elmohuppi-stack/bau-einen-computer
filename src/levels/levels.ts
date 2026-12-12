import type { Circuit } from '../engine/types';
import { buildSolution } from './builder';

export interface NumberView {
  label: string;
  /** Pins, niederwertigstes Bit zuerst. */
  pins: string[];
}

export interface Level {
  id: string;
  chapter: string;
  title: string;
  /** Einführungstext (Absätze). */
  story: string[];
  goal: string;
  inputs: string[];
  outputs: string[];
  fn: (ins: number[]) => number[];
  /** Bausteine, die in dieser Aufgabe zur Verfügung stehen. */
  palette: string[];
  /** Nach dem Lösen wird die Schaltung als neuer Baustein gespeichert. */
  produces?: { id: string; name: string; symbol?: string; description: string };
  /** Hilfestufe 2: Hinweis auf die richtige Verbindung. */
  hint: string;
  /** Hilfestufe 3: das zugrunde liegende Prinzip. */
  principle: string;
  /** Hilfestufe 4: Lösungsvorschlag. */
  solution: Circuit;
  numbers?: NumberView[];
}

export interface Chapter {
  id: string;
  title: string;
  subtitle: string;
  /** Noch nicht umgesetzte Kapitel werden als Ausblick angezeigt. */
  comingSoon?: boolean;
}

export const CHAPTERS: Chapter[] = [
  { id: 'signals', title: 'Binärsignale und Schalter', subtitle: '0 und 1, Eingänge und Ausgänge' },
  { id: 'gates', title: 'Logikgatter', subtitle: 'Aus NAND wird alles' },
  { id: 'arith', title: 'Arithmetik', subtitle: 'Der Computer lernt rechnen' },
  { id: 'alu', title: 'Multiplexer und ALU', subtitle: 'Steuersignale und Rechenwerk', comingSoon: true },
  { id: 'seq', title: 'Sequenzielle Logik', subtitle: 'Flip-Flops, Takt und Register', comingSoon: true },
  { id: 'mem', title: 'Speicher und Adressierung', subtitle: 'RAM selbst gebaut', comingSoon: true },
  { id: 'cpu', title: 'CPU und Steuerwerk', subtitle: 'Fetch – Decode – Execute', comingSoon: true },
  { id: 'asm', title: 'Maschinencode und Assembler', subtitle: 'Programme für die eigene CPU', comingSoon: true },
  { id: 'lang', title: 'Hochsprache und Compiler', subtitle: 'Vom Text zum Maschinencode', comingSoon: true },
  { id: 'final', title: 'Endprojekt', subtitle: 'Dein eigenes Programm auf deinem Computer', comingSoon: true },
];

const io2 = { inputs: ['a', 'b'], outputs: ['out'] };

export const LEVELS: Level[] = [
  {
    id: 'light',
    chapter: 'signals',
    title: 'Licht an!',
    story: [
      'Willkommen in der Logic Factory. Hier baust du Schritt für Schritt einen echten Computer – angefangen bei einem einzelnen Schalter.',
      'Ein Computer kennt nur zwei Zustände: Strom fließt (1) oder Strom fließt nicht (0). Ein solcher Zustand heißt Bit.',
      'Links siehst du einen Schalter A, rechts eine Lampe L. Ziehe eine Leitung vom Ausgang des Schalters (dem Punkt rechts) zum Eingang der Lampe. Klicke danach auf den Schalter, um ihn umzulegen.',
    ],
    goal: 'Die Lampe L soll genau dann leuchten, wenn der Schalter A eingeschaltet ist.',
    inputs: ['A'],
    outputs: ['L'],
    fn: ([a]) => [a],
    palette: [],
    hint: 'Ziehe mit gedrückter Maustaste vom Punkt rechts am Schalter A zum Punkt links an der Lampe L.',
    principle: 'Eine Leitung überträgt ein Signal unverändert: Liegt am Anfang eine 1 an, liegt auch am Ende eine 1 an.',
    solution: buildSolution({ inputs: ['A'], outputs: ['L'] }, (b) => b.wire('in:A', 0, 'out:L', 0)),
  },
  {
    id: 'nand',
    chapter: 'signals',
    title: 'Das NAND-Gatter',
    story: [
      'Verbindet man zwei Schalter in Reihe, fließt nur Strom, wenn beide geschlossen sind. Hängt man daran eine Schaltung, die das Ergebnis umkehrt, erhält man ein NAND-Gatter („Nicht-Und“).',
      'Das NAND ist der einzige fertige Baustein in diesem Spiel. Aus ihm wirst du alle anderen Gatter, Rechenwerke und am Ende einen ganzen Computer bauen.',
      'Ziehe ein NAND aus der Bauteilleiste auf die Arbeitsfläche und verbinde es. Probiere alle vier Schalterstellungen aus.',
    ],
    goal: 'Die Lampe soll leuchten, außer wenn beide Schalter a und b eingeschaltet sind.',
    ...io2,
    fn: ([a, b]) => [a & b ? 0 : 1],
    palette: ['NAND'],
    hint: 'Verbinde a mit dem oberen und b mit dem unteren Eingang des NAND, und den NAND-Ausgang mit der Lampe.',
    principle: 'NAND liefert 0 nur dann, wenn alle Eingänge 1 sind. In jedem anderen Fall liefert es 1.',
    solution: buildSolution(io2, (b) => {
      const g = b.add('NAND', 330, 240);
      b.wire('in:a', 0, g, 0);
      b.wire('in:b', 0, g, 1);
      b.wire(g, 0, 'out:out', 0);
    }),
  },
  {
    id: 'not',
    chapter: 'gates',
    title: 'NOT – der Umkehrer',
    story: [
      'Dein erstes eigenes Gatter: NOT kehrt ein Signal um. Aus 0 wird 1, aus 1 wird 0.',
      'Du hast nur ein NAND zur Verfügung. Ein Ausgang darf übrigens mit mehreren Eingängen verbunden werden.',
      'Wenn deine Schaltung alle Tests besteht, wird sie zu einem neuen Baustein „NOT“ in deiner Bibliothek.',
    ],
    goal: 'out soll immer das Gegenteil von in sein.',
    inputs: ['in'],
    outputs: ['out'],
    fn: ([a]) => [a ? 0 : 1],
    palette: ['NAND'],
    produces: { id: 'NOT', name: 'NOT', symbol: '1', description: 'Kehrt das Signal um.' },
    hint: 'Führe das Signal in auf beide Eingänge desselben NAND.',
    principle: 'Sind beide Eingänge eines NAND gleich, gilt: NAND(x, x) = NICHT(x UND x) = NICHT x.',
    solution: buildSolution({ inputs: ['in'], outputs: ['out'] }, (b) => {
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
      'AND („Und“) liefert nur dann 1, wenn beide Eingänge 1 sind.',
      'Du hast jetzt dein eigenes NOT in der Bauteilleiste. Doppelklicke auf einen eingebauten Baustein, um hineinzuschauen.',
    ],
    goal: 'out = 1 genau dann, wenn a = 1 und b = 1.',
    ...io2,
    fn: ([a, b]) => [a & b],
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
      'OR („Oder“) liefert 1, sobald mindestens einer der Eingänge 1 ist.',
      'Das ist kniffliger. Schau dir die Wahrheitstabelle des NAND an und vergleiche sie mit der von OR.',
    ],
    goal: 'out = 1, wenn a = 1 oder b = 1 (oder beide).',
    ...io2,
    fn: ([a, b]) => [a | b],
    palette: ['NAND', 'NOT', 'AND'],
    produces: { id: 'OR', name: 'OR', symbol: '≥1', description: 'Liefert 1, wenn mindestens ein Eingang 1 ist.' },
    hint: 'Kehre zuerst beide Eingänge mit je einem NOT um und führe sie dann in ein NAND.',
    principle:
      'De Morgan: a ODER b = NICHT(NICHT a UND NICHT b). Ein NAND mit umgekehrten Eingängen ist also ein OR.',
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
    fn: ([a, b]) => [a ^ b],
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
    id: 'halfadder',
    chapter: 'arith',
    title: 'Der Halbaddierer',
    story: [
      'Jetzt rechnet dein Computer zum ersten Mal! Im Binärsystem gilt: 0+0 = 0, 0+1 = 1, 1+0 = 1 und 1+1 = 10 (also „0, eins im Sinn“).',
      'Ein Halbaddierer addiert zwei Bits. Er hat zwei Ausgänge: die Summe (sum) und den Übertrag (carry).',
      'Schau dir die Spalten sum und carry in der Wahrheitstabelle genau an. Kommen sie dir bekannt vor?',
    ],
    goal: 'Addiere a und b: sum ist die Einerstelle, carry der Übertrag.',
    inputs: ['a', 'b'],
    outputs: ['sum', 'carry'],
    fn: ([a, b]) => [a ^ b, a & b],
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR'],
    produces: { id: 'HA', name: 'Halbaddierer', symbol: 'HA', description: 'Addiert zwei Bits zu Summe und Übertrag.' },
    hint: 'sum ist genau die Wahrheitstabelle von XOR, carry die von AND. Beide Gatter bekommen a und b.',
    principle:
      'Die Summe zweier Bits ist 1, wenn genau eines 1 ist (XOR). Ein Übertrag entsteht nur bei 1+1 (AND).',
    solution: buildSolution({ inputs: ['a', 'b'], outputs: ['sum', 'carry'] }, (b) => {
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
    inputs: ['a', 'b', 'c'],
    outputs: ['sum', 'carry'],
    fn: ([a, b, c]) => [a ^ b ^ c, (a & b) | (a & c) | (b & c)],
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'HA'],
    produces: { id: 'FA', name: 'Volladdierer', symbol: 'VA', description: 'Addiert drei Bits zu Summe und Übertrag.' },
    hint: 'Ein Halbaddierer addiert a und b. Ein zweiter addiert dessen Summe und c. Die beiden Überträge verknüpfst du mit OR.',
    principle:
      'a + b + c kann man in zwei Schritten rechnen: (a + b) + c. Es kann höchstens in einem der beiden Schritte ein Übertrag entstehen.',
    solution: buildSolution({ inputs: ['a', 'b', 'c'], outputs: ['sum', 'carry'] }, (b) => {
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
      'Jetzt wird es ernst: Dein Computer soll zwei Zahlen von 0 bis 15 addieren. Jede Zahl besteht aus 4 Bits – a0 ist das niederwertigste Bit (Wert 1), a3 das höchstwertige (Wert 8).',
      'Reihe vier Volladdierer hintereinander: Der Übertrag jeder Stelle wird an die nächste weitergereicht – genau wie beim schriftlichen Addieren.',
      'Ein unverbundener Eingang hat immer den Wert 0.',
    ],
    goal: 'Berechne S = A + B. s0…s3 sind die Summenbits, c ist der Übertrag (Wert 16).',
    inputs: ['a0', 'b0', 'a1', 'b1', 'a2', 'b2', 'a3', 'b3'],
    outputs: ['s0', 's1', 's2', 's3', 'c'],
    fn: (ins) => {
      let a = 0;
      let bb = 0;
      for (let i = 0; i < 4; i++) {
        a |= ins[2 * i] << i;
        bb |= ins[2 * i + 1] << i;
      }
      const s = a + bb;
      return [0, 1, 2, 3, 4].map((i) => (s >> i) & 1);
    },
    palette: ['NAND', 'NOT', 'AND', 'OR', 'XOR', 'HA', 'FA'],
    produces: { id: 'ADD4', name: '4-Bit-Addierer', symbol: '+4', description: 'Addiert zwei 4-Bit-Zahlen.' },
    numbers: [
      { label: 'A', pins: ['a0', 'a1', 'a2', 'a3'] },
      { label: 'B', pins: ['b0', 'b1', 'b2', 'b3'] },
      { label: 'S', pins: ['s0', 's1', 's2', 's3', 'c'] },
    ],
    hint: 'Volladdierer i bekommt ai und bi. Sein carry geht in den Eingang c des Volladdierers i+1. Beim ersten bleibt c offen (= 0).',
    principle:
      'Ripple-Carry-Addierer: Wie beim schriftlichen Addieren wird Stelle für Stelle addiert und der Übertrag weitergereicht.',
    solution: buildSolution(
      { inputs: ['a0', 'b0', 'a1', 'b1', 'a2', 'b2', 'a3', 'b3'], outputs: ['s0', 's1', 's2', 's3', 'c'] },
      (b) => {
        const fa = [0, 1, 2, 3].map((i) => b.add('FA', 330 + i * 60, 40 + i * 128));
        fa.forEach((f, i) => {
          b.wire(`in:a${i}`, 0, f, 0);
          b.wire(`in:b${i}`, 0, f, 1);
          if (i > 0) b.wire(fa[i - 1], 1, f, 2);
          b.wire(f, 0, `out:s${i}`, 0);
        });
        b.wire(fa[3], 1, 'out:c', 0);
      },
    ),
  },
];

export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
