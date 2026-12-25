import { getLang } from '../i18n';
/** Methoden und Denkweisen als Karten zum Nachschlagen. */
export interface Method {
  id: string;
  title: string;
  question: string;
  how: string[];
}

const DEBUG_STEPS_DE: { title: string; text: string }[] = [
  { title: 'Nachstellen', text: 'Bei welcher Eingabe geht es schief? Stelle genau diesen Fall ein.' },
  { title: 'Vergleichen', text: 'Was sollte herauskommen, was kommt heraus, und welche Fälle stimmen?' },
  { title: 'Vermuten', text: 'Welcher Teil der Schaltung ist nur an den falschen Fällen beteiligt?' },
  { title: 'Halbieren', text: 'Sieh in der Mitte nach, ob das Signal dort noch stimmt.' },
  { title: 'Nur eine Sache ändern', text: 'Sonst weißt du nicht, welche Änderung gewirkt hat.' },
  { title: 'Alles neu prüfen', text: 'Ist dabei etwas anderes kaputtgegangen?' },
  { title: 'Erklären', text: 'Was war die Ursache? Sag es in einem Satz.' },
];

const METHODS_DE: Method[] = [
  {
    id: 'debug',
    title: 'Gut debuggen',
    question: 'Wo steckt der Fehler?',
    how: DEBUG_STEPS_DE.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`),
  },
  {
    id: 'predict',
    title: 'Vorhersagen',
    question: 'Was erwarte ich, bevor ich es ausprobiere?',
    how: ['Lege dich fest, bevor du schaltest.', 'Lagst du daneben, hast du genau dort etwas zu lernen.'],
  },
  {
    id: 'compare',
    title: 'Wahrheitstabellen vergleichen',
    question: 'In welchen Feldern unterscheiden sie sich?',
    how: [
      'Stelle bei zwei Eingängen beide Tabellen als 2×2-Feld nebeneinander.',
      'Suche die Felder, die nicht gleich sind. Ein einziges anderes Feld heißt: Du bist nah dran.',
      'Achte auf Muster: eine einzelne 1 (AND), eine einzelne 0 (OR, NAND), ein Schachbrett (XOR).',
    ],
  },
  {
    id: 'hold',
    title: 'Einen Eingang festhalten',
    question: 'Was passiert bei a = 0, was bei a = 1?',
    how: [
      'Wähle einen Eingang und lies die Tabelle in zwei Hälften.',
      'Jede Hälfte ist eine kleinere Aufgabe mit einem Eingang weniger.',
      'Am Ende wählt der festgehaltene Eingang zwischen beiden Lösungen, wie eine Weiche.',
    ],
  },
  {
    id: 'rows',
    title: 'Zeile für Zeile bauen',
    question: 'Für welche Fälle soll eine 1 herauskommen?',
    how: [
      'Markiere jede Zeile mit einer 1 am Ausgang.',
      'Baue für jede dieser Zeilen einen Melder: Eingänge mit 1 direkt, Eingänge mit 0 über NOT, alles mit AND verbinden.',
      'Verbinde alle Melder mit OR.',
      'So lässt sich jede Wahrheitstabelle bauen. Weil NOT, AND und OR aus NAND bestehen, reicht NAND für alles.',
    ],
  },
  {
    id: 'transform',
    title: 'Umformen',
    question: 'Geht dasselbe auch anders?',
    how: ['De Morgan: NICHT (a UND b) = (NICHT a) ODER (NICHT b).', 'Doppelte Verneinung hebt sich auf.'],
  },
  {
    id: 'smallfirst',
    title: 'Kleinen Fall zuerst',
    question: 'Klappt es mit 1 Bit, bevor ich 4 baue?',
    how: ['Baue eine Stelle und prüfe sie mit den Schaltern.', 'Erst wenn sie stimmt, vervielfältige sie.'],
  },
  {
    id: 'decompose',
    title: 'Zerlegen und wiederverwenden',
    question: 'Welches kleinere Problem wiederholt sich?',
    how: ['Teile die Aufgabe, bis du jeden Teil schon kennst.', 'Nimm dafür deine eigenen Bausteine.'],
  },
  {
    id: 'blackbox',
    title: 'Als Kasten behandeln',
    question: 'Was muss ich über das Innere nicht wissen?',
    how: ['Ein geprüfter Baustein zählt nur noch mit seinen Ein- und Ausgängen.', 'So bleibt Großes überschaubar.'],
  },
  {
    id: 'backward',
    title: 'Rückwärts denken',
    question: 'Was muss vor dem Ausgang anliegen?',
    how: ['Beginne beim gewünschten Ausgang.', 'Frage Schritt für Schritt, was jedes Gatter dafür am Eingang braucht.'],
  },
  {
    id: 'edges',
    title: 'Randfälle wählen',
    question: 'Welche Eingaben decken Fehler am ehesten auf?',
    how: [
      'Teste 0, den größten Wert und die Stellen, an denen ein Übertrag entsteht.',
      'Teste jede Betriebsart einzeln.',
    ],
  },
  {
    id: 'trace',
    title: 'Schritt für Schritt mitschreiben',
    question: 'Was ist der Zustand vor und nach dem Schritt?',
    how: [
      'Ändere immer nur einen Eingang oder gib einen einzelnen Takt.',
      'Halte fest, was sich geändert hat und was gleich geblieben ist. Der Zeitverlauf hilft dabei.',
    ],
  },
  {
    id: 'cut',
    title: 'Rückleitung auftrennen',
    question: 'Welchen Wert soll der Ausgang als Nächstes haben?',
    how: [
      '1. Trenne die Rückleitung in Gedanken auf. Der alte Ausgang wird ein weiterer Eingang: „alt“.',
      '2. Schreib auf, was der neue Wert in jedem Fall sein soll. „Bleibt, wie es war“ heißt: neu = alt.',
      '3. Baue diese Tabelle wie jede andere Schaltung, noch ohne Rückkopplung.',
      '4. Verbinde den neuen Wert mit „alt“ und probiere im Zeitverlauf aus, ob er sich hält.',
    ],
  },
  {
    id: 'tradeoff',
    title: 'Abwägen',
    question: 'Was gewinne ich, was kostet es?',
    how: ['Weniger Gatter, weniger Zeit und leichter zu verstehen geht selten alles zugleich.'],
  },
];

const DEBUG_STEPS_EN: typeof DEBUG_STEPS_DE = [
  { title: 'Reproduce', text: 'For which input does it go wrong? Set exactly that case.' },
  { title: 'Compare', text: 'What should come out, what does come out, and which cases are right?' },
  { title: 'Suspect', text: 'Which part of the circuit is involved only in the wrong cases?' },
  { title: 'Halve', text: 'Look in the middle to see whether the signal is still right there.' },
  { title: 'Change one thing only', text: 'Otherwise you will not know which change had the effect.' },
  { title: 'Check everything again', text: 'Did something else break in the process?' },
  { title: 'Explain', text: 'What was the cause? Say it in one sentence.' },
];

const METHODS_EN: Method[] = [
  {
    id: 'debug',
    title: 'Debug well',
    question: 'Where is the fault?',
    how: DEBUG_STEPS_EN.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`),
  },
  {
    id: 'predict',
    title: 'Predict',
    question: 'What do I expect before I try it?',
    how: [
      'Commit yourself before you switch.',
      'If you were wrong, that is exactly where there is something to learn.',
    ],
  },
  {
    id: 'compare',
    title: 'Compare truth tables',
    question: 'In which cells do they differ?',
    how: [
      'With two inputs, put both tables side by side as 2×2 grids.',
      'Find the cells that are not equal. A single different cell means you are close.',
      'Watch for patterns: a single 1 (AND), a single 0 (OR, NAND), a checkerboard (XOR).',
    ],
  },
  {
    id: 'hold',
    title: 'Hold one input fixed',
    question: 'What happens for a = 0, what for a = 1?',
    how: [
      'Pick one input and read the table in two halves.',
      'Each half is a smaller task with one input less.',
      'At the end the fixed input chooses between both solutions, like a selector.',
    ],
  },
  {
    id: 'rows',
    title: 'Build row by row',
    question: 'For which cases should a 1 come out?',
    how: [
      'Mark every row with a 1 at the output.',
      'Build a detector for each: inputs that are 1 directly, inputs that are 0 through NOT, join all with AND.',
      'Join all detectors with OR.',
      'Any truth table can be built this way. Since NOT, AND and OR are made of NAND, NAND is enough for everything.',
    ],
  },
  {
    id: 'transform',
    title: 'Transform',
    question: 'Can the same be done differently?',
    how: ['De Morgan: NOT (a AND b) = (NOT a) OR (NOT b).', 'A double negation cancels out.'],
  },
  {
    id: 'smallfirst',
    title: 'Small case first',
    question: 'Does it work with 1 bit before I build 4?',
    how: ['Build one place and check it with the switches.', 'Only when it is right, repeat it.'],
  },
  {
    id: 'decompose',
    title: 'Break down and reuse',
    question: 'Which smaller problem repeats?',
    how: ['Split the task until you already know every piece.', 'Use your own parts for them.'],
  },
  {
    id: 'blackbox',
    title: 'Treat it as a box',
    question: 'What do I not need to know about the inside?',
    how: ['A checked part counts only by its inputs and outputs.', 'That keeps big things manageable.'],
  },
  {
    id: 'backward',
    title: 'Think backwards',
    question: 'What has to be present before the output?',
    how: ['Start at the output you want.', 'Ask step by step what each gate needs at its input for that.'],
  },
  {
    id: 'edges',
    title: 'Choose edge cases',
    question: 'Which inputs are most likely to reveal faults?',
    how: ['Test 0, the largest value and the places where a carry arises.', 'Test every mode separately.'],
  },
  {
    id: 'trace',
    title: 'Note it step by step',
    question: 'What is the state before and after the step?',
    how: [
      'Change only one input at a time or give a single clock pulse.',
      'Note what changed and what stayed the same. The timeline helps.',
    ],
  },
  {
    id: 'cut',
    title: 'Cut the feedback wire',
    question: 'What value should the output have next?',
    how: [
      '1. Imagine the feedback wire cut. The old output becomes another input: “old”.',
      '2. Write down what the new value should be in each case. “Stays as it was” means: next = old.',
      '3. Build this table like any other circuit, still without feedback.',
      '4. Connect the new value to “old” and try in the timeline whether it holds.',
    ],
  },
  {
    id: 'tradeoff',
    title: 'Weigh up',
    question: 'What do I gain, what does it cost?',
    how: ['Fewer gates, less time and easier to understand rarely all come together.'],
  },
];

export const debugSteps = () => (getLang() === 'en' ? DEBUG_STEPS_EN : DEBUG_STEPS_DE);
export const methods = () => (getLang() === 'en' ? METHODS_EN : METHODS_DE);
export const methodById = (id: string) => methods().find((m) => m.id === id);
