# Logic Factory – Vom Schalter zum Programm

Ein Lernspiel im Browser: Schritt für Schritt einen Computer selbst bauen, vom NAND-Gatter aufwärts
(nach *The Elements of Computing Systems / Nand2Tetris*). Läuft komplett im Browser; der Fortschritt liegt in IndexedDB,
mit einer synchronen Notfallkopie in `localStorage`.

Wohin sich das Spiel entwickelt und was als Nächstes kommt, steht in der [Roadmap](ROADMAP.md).

```bash
npm install
npm run dev          # Entwicklungsserver auf http://localhost:5173
npm test             # Tests der Engine, der Speicher-Migration und aller Musterlösungen
npm run lint         # statische Prüfung (oxlint + ESLint)
npm run format       # Prettier auf Quellcode und Konfiguration anwenden
npm run format:check # Formatierung prüfen (CI-Gate)
npm run check        # Lint + Tests + Build (wie in der CI)
npm run build        # statischer Build in dist/
```

**Tooling:** `tsc` kommt aus `@typescript/native` (TypeScript 7). Der Paketname `typescript` ist auf
`@typescript/typescript6` aliasiert, damit `typescript-eslint` die stabile TypeScript-6-API nutzt — der offizielle
Side-by-Side-Weg für Tools, die TS 7 noch nicht unterstützen.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/engine` | Datenmodell, Compiler (löst Bausteine bis auf NAND auf), Simulation, Validierung, Layout |
| `src/levels` | Lernpfad: Kapitel, Aufgaben, Musterlösungen, Umwandlung gelöster Aufgaben in Bausteine |
| `src/ui` | SVG-Schaltungseditor, Arbeitsbereich, Wahrheitstabelle, gestufte Hilfe |
| `src/storage` | Spielstand in IndexedDB |

## Simulation

- **Busse:** Anschlüsse haben eine Breite (1–16 Bit). Teiler und Bündler zerlegen und fügen Busse zusammen. Falsche Breiten werden an der Leitung angezeigt.
- **Deterministisch:** Der Gatter-Graph wird in Schleifen (starke Zusammenhangskomponenten) und schleifenfreie Teile zerlegt. Schleifenfreie Teile werden einmal in Abhängigkeitsreihenfolge berechnet. In Schleifen (Latch aus NAND) rechnen alle Gatter gleichzeitig aus dem Zustand des vorigen Schritts; das Ergebnis hängt nicht von der Reihenfolge ab, schwingende Schaltungen werden erkannt.
- **Takt:** Das D-Flip-Flop (`DFF`) ist der zweite Grundbaustein. Es übernimmt bei steigender Flanke 1 Bit; alle Flip-Flops einer Flanke tasten gleichzeitig ab. Reset/Enable/fallende Flanke gibt es nicht.
- **Abkürzung:** Kleine, rein kombinatorische Bausteine (bis 12 Eingangsbits) werden aus ihrer eigenen Schaltung in eine Tabelle übersetzt und nicht mehr in Gatter zerlegt. Das Verhalten ist identisch (durch Tests belegt). Der Baustein, in den man hineinschaut, wird immer vollständig zerlegt und zeigt echte Signale. Sequenzielle Bausteine werden nicht abgekürzt.
- **Prüfvorschrift als Daten:** `spec` ist entweder `expr` (Ausdrücke wie `(a + b + cin) >> 4`) oder `seq` (Testablauf mit Schritten und Taktimpulsen). Komplette Level und Lösungen liegen derzeit noch als TypeScript-Code vor; die JSON-Content-Pipeline ist geplant.

## Technische Grenzen (aktueller Stand)

- **Busbreite:** 1–16 Bit; Werte werden als 32-Bit-Ganzzahlen simuliert und auf die Anschlussbreite maskiert.
- **LUT-Abkürzung:** nur kombinatorisch und nur bis 12 Eingangsbits; sequenzielle Bausteine werden vollständig zerlegt.
- **Prüfung:** vollständig bis 10 Eingangsbits (max. 1024 Vektoren); darüber strukturierte Randfälle plus 300 deterministische Zufallsvektoren. Das ist keine formale Äquivalenzprüfung.
- **Kein Speicher-/CPU-Modell:** Register/RAM/ROM, CPU, Assembler und Compiler sind noch nicht implementiert; die Kapitel sind als „in Vorbereitung“ markiert.
- **Main Thread:** Kompilieren, LUT-Aufbau und Prüfen laufen im Browser-Hauptthread; ein Worker ist geplant.
- **Persistenz:** Save v3 als ein Blob in IndexedDB plus `localStorage`-Notfallkopie; kein Multi-Tab-Konfliktmanagement, kein Cloud-Sync, Import ohne Größenlimit.
- **Umfang:** 45 Level, 18 produzierte Bausteine, 3 optionale Aufgaben, 6 aktive und 5 geplante Kapitel.
- **Browser:** moderne Browser (ES2022, Pointer Events, SVG, IndexedDB, `ResizeObserver`); kein IE/Altbrowser.

Einziger kombinatorischer Grundbaustein ist **NAND**. Jede Aufgabe mit eigenem Baustein (`produces`, z. B. NOT, AND, OR, XOR,
Halb- und Volladdierer) legt diesen in der Bibliothek ab; spätere Aufgaben verwenden genau diese selbst gebauten Bausteine
(NOT → AND → OR → XOR → Halbaddierer → Volladdierer → 4-Bit-Addierer). Einstiegs- und Reparaturaufgaben ohne eigenes Produkt
erweitern stattdessen nur den Fortschritt.

## Lernpfad und Lernlogik

- **Einstieg über Strom und Relais.** Die ersten Aufgaben (`VCC`, `RELAY`, `RELAY_NC`, `JOIN`) führen Reihen- und Parallelschaltung ein. Das NAND baut man dort aus Relais nach; es ist danach ein Grundbaustein, dessen kanonisches Relais-Innenleben man per Doppelklick sieht (`NAND.circuit`, wird nur beim Hineinschauen zerlegt, simuliert wird direkt).
- **Aufgabentypen:** Bauen, Reparatur (`start`), Optimieren (`maxNand`), Rätsel (`hideExpected`, versteckter Baustein `MYSTERY`, der nicht als Lösung verwendet werden darf). `optional` ist nur ein Etikett („Zusatz“).
- **Freie Reihenfolge:** Alle Aufgaben sind jederzeit offen, die Reihenfolge ist eine Empfehlung. Fehlende Bausteine stellt `levels/loan.ts` aus den Musterlösungen als Leihgabe bereit (`ComponentDef.loaned`): nutzbar, aber nicht einsehbar, nicht in der Freien Werkstatt und nie im Spielstand. Wer den Baustein selbst baut, ersetzt damit die Leihgabe.
- **Prüfen:** `levels/check.ts` (`runLevel`) = Spezifikation plus NAND-Höchstzahl. Die Wahrheitstabelle zeigt die Ist-Werte erst nach „Schaltung prüfen“.
- **Hilfe:** `levels/diagnose.ts` benennt konstante Ausgänge, ignorierte Eingänge und verwechselte Gatter. Sollwerte nennt die Hilfe erst nach dem Prüfen. Tiefere Hilfestufen werden erst nach einem Prüfversuch freigeschaltet; bei Rätseln bleiben Sollwerte und Prinzip verborgen.
- **Musterlösung:** Wer sie lädt, markiert die Aufgabe als „mit Lösung“ (`SaveState.assisted`). Die Markierung verschwindet erst, wenn man neu beginnt und die Aufgabe ohne geladene Lösung besteht (`SaveState.solutionLoaded` merkt sich das über das Verlassen der Aufgabe hinweg). Wer schon selbst gelöst hat, behält Status und eigenen Baustein.
- **Verstehen:** Nach dem Lösen zeigt jede Aufgabe ihr Prinzip (`principle`). Sechs Kernaufgaben stellen vorher eine freiwillige Vorhersagefrage (`prediction`).
- **Denkwerkzeuge:** Werkzeugkasten mit Methodenkarten (`levels/methods.ts`), geführte Fehlersuche in sieben Schritten nach einem Fehlversuch und in Reparaturaufgaben (`ui/DebugGuide.tsx`), 2×2-Tafel bei zwei Eingängen.
- **Optimieren zählt:** Eine eigene, sparsamere Lösung ersetzt den Baustein (`improves`).
- **Vorzeichen:** „± Vorzeichen“ liest Buswerte im Zweierkomplement; die Bits bleiben gleich.
- **Spielstand-Sicherung:** Einen unlesbaren Spielstand (z. B. von einer neueren Version) sichert die App, bevor sie speichert; er lässt sich in der Übersicht herunterladen.
- Das Positionspapier steht in [docs/positionspapier.md](docs/positionspapier.md).

## In Science & Fun

Ausgeliefert wird Logic Factory auf Science & Fun unter
[science.elmarhepp.de/apps/bau-einen-computer/](https://science.elmarhepp.de/apps/bau-einen-computer/).
Dort liegt nur der fertige Build, mit relativen Pfaden und ohne Zugriff auf fremde Server.
Aktualisieren:

```bash
npm run to-science   # testet, baut und ersetzt ../science-and-fun/apps/bau-einen-computer/ komplett
cd ../science-and-fun
git add apps/bau-einen-computer && git commit -m "Logic Factory: … (bau-einen-computer <commit>)"
git push && ./deploy.sh main elmarhepp
```

Das Repo `science-and-fun` muss dazu neben diesem liegen. Im Commit dort den Commit von hier nennen.
Der Zurück-Link „← Science & Fun“ und „Datenschutz“ steht in der Kopfzeile und zeigt relativ auf `../../index.html` und `../../datenschutz.html`.
