/** Methoden und Denkweisen als Karten zum Nachschlagen. */
export interface Method {
  id: string;
  title: string;
  question: string;
  how: string[];
}

export const DEBUG_STEPS: { title: string; text: string }[] = [
  { title: 'Nachstellen', text: 'Bei welcher Eingabe geht es schief? Stelle genau diesen Fall ein.' },
  { title: 'Vergleichen', text: 'Was sollte herauskommen, was kommt heraus, und welche Fälle stimmen?' },
  { title: 'Vermuten', text: 'Welcher Teil der Schaltung ist nur an den falschen Fällen beteiligt?' },
  { title: 'Halbieren', text: 'Sieh in der Mitte nach, ob das Signal dort noch stimmt.' },
  { title: 'Nur eine Sache ändern', text: 'Sonst weißt du nicht, welche Änderung gewirkt hat.' },
  { title: 'Alles neu prüfen', text: 'Ist dabei etwas anderes kaputtgegangen?' },
  { title: 'Erklären', text: 'Was war die Ursache? Sag es in einem Satz.' },
];

export const METHODS: Method[] = [
  {
    id: 'debug',
    title: 'Gut debuggen',
    question: 'Wo steckt der Fehler?',
    how: DEBUG_STEPS.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`),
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

export const methodById = (id: string) => METHODS.find((m) => m.id === id);
