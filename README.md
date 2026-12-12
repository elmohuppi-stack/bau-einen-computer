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

Einziger fest eingebauter Baustein ist **NAND**. Jede gelöste Aufgabe wird zu einem Baustein in der Bibliothek,
und spätere Aufgaben verwenden genau diese selbst gebauten Bausteine (NOT → AND → OR → XOR → Halbaddierer → Volladdierer → 4-Bit-Addierer).
