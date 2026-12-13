# Logic Factory – Vom Schalter zum Programm

Ein Lernspiel im Browser: Schritt für Schritt einen Computer selbst bauen, vom NAND-Gatter aufwärts
(nach *The Elements of Computing Systems / Nand2Tetris*). Läuft komplett im Browser, Fortschritt wird in IndexedDB gespeichert.

```bash
npm install
npm run dev     # Entwicklungsserver auf http://localhost:5173
npm test        # Tests der Engine und aller Musterlösungen
npm run build   # statischer Build in dist/
```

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
- **Takt:** Das D-Flip-Flop (`DFF`) ist der zweite Grundbaustein. Alle Flip-Flops einer Taktflanke tasten gleichzeitig ab.
- **Abkürzung:** Kleine, rein kombinatorische Bausteine (bis 12 Eingangsbits) werden aus ihrer eigenen Schaltung in eine Tabelle übersetzt und nicht mehr in Gatter zerlegt. Das Verhalten ist identisch (durch Tests belegt). Der Baustein, in den man hineinschaut, wird immer vollständig zerlegt und zeigt echte Signale.
- **Aufgaben sind Daten:** `spec` ist entweder `expr` (Ausdrücke wie `(a + b + cin) >> 4`) oder `seq` (Testablauf mit Schritten und Taktimpulsen).

Einziger kombinatorischer Grundbaustein ist **NAND**. Jede gelöste Aufgabe wird zu einem Baustein in der Bibliothek,
und spätere Aufgaben verwenden genau diese selbst gebauten Bausteine (NOT → AND → OR → XOR → Halbaddierer → Volladdierer → 4-Bit-Addierer).

## Lernpfad und Lernlogik

- **Einstieg über Strom und Relais.** Die ersten Aufgaben (`VCC`, `RELAY`, `RELAY_NC`, `JOIN`) führen Reihen- und Parallelschaltung ein. Das NAND baut man dort aus Relais nach; es ist danach ein Grundbaustein, dessen Relais-Innenleben man per Doppelklick sieht (`NAND.circuit`, wird nur beim Hineinschauen zerlegt, simuliert wird direkt).
- **Aufgabentypen:** Bauen, Reparatur (`start`), Optimieren (`maxNand`), Rätsel (`hideExpected`, versteckter Baustein `MYSTERY`). Zusatzaufgaben (`optional`) blockieren nichts.
- **Prüfen:** `levels/check.ts` (`runLevel`) = Spezifikation plus NAND-Höchstzahl. Die Wahrheitstabelle zeigt die Ist-Werte erst nach „Schaltung prüfen“.
- **Hilfe:** `levels/diagnose.ts` benennt konstante Ausgänge, ignorierte Eingänge und verwechselte Gatter.
- **Musterlösung:** Wer sie lädt, markiert die Aufgabe als „mit Lösung“ (`SaveState.assisted`); „Neu beginnen“ hebt das auf.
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
