# Logic Factory – Positionspapier

*Stand: Dezember 2026. Dieses Papier beschreibt, wofür Logic Factory steht, für wen es gedacht ist und was es bewusst nicht versucht.*

## 1. Worum es geht

Logic Factory ist ein Browser-Spiel, in dem man einen Computer von unten nach oben selbst baut: vom Schalter über Gatter, Zahlen und Rechenwerk bis zur CPU, zum Assembler und zu eigenen Programmen. Es läuft ohne Installation, speichert nur lokal und ist komplett auf Deutsch.

## 2. Für wen

**Hauptzielgruppe: Schülerinnen und Schüler ab etwa 14 Jahren**, mit oder ohne Informatikunterricht, sowie Neugierige ohne Vorwissen.

Das hat Folgen für alles Weitere:

- Einfache Sprache. Alltagsbilder (Schalter, Strom, Relais, schriftliches Addieren) kommen vor den Fachbegriffen.
- Wenig Mathematik am Anfang. Binärzahlen werden über das vertraute Stellenwertsystem eingeführt.
- Kein Wissen über Boolesche Algebra, Hardware oder Programmierung vorausgesetzt.
- Fehler sind erwünscht: Die Hilfe erklärt, was die Schaltung tut, statt nur „falsch“ zu melden.

Studierende und Selbstlerner können es nutzen, sind aber nicht der Maßstab für Tempo und Sprache.

## 3. Alleinstellung: ein durchgehender Weg zur Software

Es gibt gute Spiele und Werkzeuge für Teilstücke dieses Weges. Logic Factory will den **ganzen Weg in einer einzigen Geschichte** gehen, ohne Bruch:

> Schalter → Relais → NAND → Gatter → Binärzahlen → Addierer → ALU → Speicher → eigene CPU → Assembler → eigene Programme

Wer am Ende ein Programm auf der CPU laufen lässt, hat jede Schicht darunter selbst gebaut und kann sie sich jederzeit ansehen. Der Weg ist nicht nur ein Lehrplan, sondern das Spielprinzip: Jede gelöste Aufgabe wird zu einem Baustein für die nächste.

Dazu kommen drei unterstützende Stärken, die den Weg tragen:

1. **Durchsichtigkeit bis zum Relais.** Jeder selbst gebaute Baustein lässt sich per Doppelklick öffnen, mit live laufenden Signalen. Grundbausteine ohne eigene Schaltung werden als solche gekennzeichnet; das NAND zeigt sein kanonisches Relais-Innenleben.
2. **Lernen durch Fehlersuche.** Die Hilfe kommt in vier Stufen (Diagnose, Hinweis, Prinzip, Lösung). Tiefere Stufen werden erst nach einem Prüfversuch freigeschaltet; bei Rätseln bleiben Sollwerte und Prinzip verborgen. Die Diagnose benennt konkrete Dinge: „Der Ausgang zeigt immer 0“, „Die Schaltung verhält sich wie OR, gesucht ist XOR“.
3. **Aufgaben als Daten (Ziel).** Prüfvorschrift, Ein-/Ausgänge und Palette sind bereits Daten. Neue Level und Musterlösungen erfordern derzeit noch TypeScript-Code; eine JSON-Content-Pipeline ist geplant, damit auch Lehrkräfte Inhalte ohne Engine-Änderung ergänzen können.

## 4. Vergleich mit dem, was es schon gibt

| | Stärke | Warum Logic Factory etwas anderes tut |
|---|---|---|
| **NandGame** | Sehr klar, kurze Aufgaben, bis zum kleinen Rechner | Englisch, kein Hineinschauen in Live-Signale, endet vor Assembler und Compiler |
| **Turing Complete** | Tiefe, viele Aufgaben, bis zum eigenen Prozessor | Kostenpflichtiger Download, Englisch, setzt Durchhaltevermögen und Vorwissen voraus |
| **Digital Logic Sim** | Schönes Werkzeug, Spieler bauen frei | Kein geführter Lernweg, keine Prüfung |
| **Logisim / CircuitVerse** | Mächtige Simulatoren für Studium und Lehre | Werkzeug, kein Spiel; ohne Aufgabenführung und Hilfe |
| **Nand2Tetris** | Das Standardwerk, inhaltlich der Maßstab | Textbuch und Hardware-Beschreibungssprache, nichts zum Anfassen; für Schüler hohe Hürde |

Logic Factory will nicht in jedem Punkt besser sein, sondern eine Lücke füllen: ein **deutschsprachiger, geführter und durchsichtiger** Weg vom Schalter zum Programm, der im Browser startet.

## 5. Stärken und Schwächen

**Stärken**

- Sofort im Browser nutzbar, nichts zu installieren, Daten bleiben beim Spieler.
- Durchgängige Geschichte statt einzelner Rätsel.
- Deutsche Texte, auf Schüler zugeschnitten.
- Der Einstieg beginnt bei Strom und Schaltern (Relais), nicht bei einem abstrakten NAND-Gatter. Das NAND wird erst gebaut und dann zum Werkzeug.
- Abwechslung der Aufgabentypen: Bauen, Reparieren, Optimieren, Rätsel (geheimer Baustein).
- Ehrlicher Lernstand: Wer die Musterlösung lädt, bekommt die Aufgabe als „mit Lösung“ markiert. Die Markierung verschwindet erst, wenn die Aufgabe nachweislich ohne geladene Lösung bestanden wurde.

**Schwächen**

- **Umfang.** Umgesetzt sind Schalter/Relais, Gatter, Binärzahlen, Arithmetik und die ALU (5 aktive Kapitel). Speicher, CPU, Assembler und Compiler fehlen noch (6 geplante Kapitel). Das Versprechen des ganzen Weges ist erst erfüllt, wenn sie da sind.
- **Technische Grenzen.** 16-Bit-Busse, LUT nur bis 12 kombinatorische Eingangsbits, keine RAM-/CPU-Modelle, alles im Main Thread. Details und Konsequenzen stehen in `plan.md` §0.6 und `README.md`.
- **Prüfabdeckung.** Vollständig geprüft wird nur bis 10 Eingangsbits; darüber gibt es Randfälle und Stichproben, keine formale Äquivalenz.
- **Keine Gemeinschaft.** Kein Teilen von Lösungen, keine Bestenlisten, keine Werkstatt-Galerie.
- **Bedienkomfort.** Noch keine Mehrfachauswahl, kein Kopieren und Einfügen, keine Tastenkürzel für Duplikate.
- **Leistung.** Sehr große Schaltungen (viele Hundert Bausteine) sind noch nicht auf flüssiges Zeichnen getrimmt; die Wahrheitstabelle kann bis 1024 Zeilen rendern.
- **Kein begleitendes Lehrbuch.** Die Texte im Spiel erklären, aber ersetzen kein Buch.
- **Nicht mit echten Lernenden getestet.** Alle pädagogischen Annahmen sind bisher plausibel, nicht belegt.

## 6. Was das Projekt bewusst tut und lässt

**Tut:**

- **Geplant:** eine kleine, eigene CPU statt eines nachgebauten Lehrbuch-Prozessors. Die Registerbreite wird in ADR-006 entschieden; heute ist das Modell auf 16 Bit begrenzt.
- **Geplant:** Assembler und Compiler als „Glaskasten“: Man sieht, wie aus Text Maschinencode wird, Schritt für Schritt.
- **Ziel:** Aufgaben als Daten, damit Inhalte wachsen können, ohne die Engine anzufassen. Heute sind Prüfvorschrift, IO und Palette Daten; Level/Solutions sind noch Code.
- Alles lokal: kein Konto, kein Server, Export und Import des Spielstands als Datei (IndexedDB + Notfallkopie in `localStorage`).

**Lässt (vorerst):**

- Kein Mehrspieler, keine Cloud, keine Werbung.
- Keine Nachbildung bestehender Lehrpläne.
- Kein vollständiger Ersatz für Logisim oder ein Hardwarepraktikum.
- Keine Bewertung für Noten. Fortschrittsübersichten für Klassen sind eine spätere Möglichkeit, aber nicht Teil des Kerns.

## 7. Offene Punkte

- **Phase 4:** Verhaltensmodelle für zustandsbehaftete Bausteine (Register, RAM/ROM), damit große Speicher ohne Gatter-Expansion simuliert werden können.
- **Phase 3:** Versionierte, unveränderliche Bausteine, damit spätere Änderungen alte Schaltungen nicht brechen (heute: Kopien + Import-Validierung, aber keine Versions-IDs).
- **Phase 3:** Strukturierte Diagnostik, Spec-IR und Property-/Äquivalenzprüfung für mehr als 10 Eingangsbits.
- **Phase 2:** Vorhersagefragen („Was passiert, wenn du 1 und 1 eingibst?“), Lernziele, Fehlkonzepte und Transfervarianten.
- **Phase 4/5:** Bedienkomfort und Leistung der Zeichenfläche (Mehrfachauswahl, Copy/Paste, Worker, Virtualisierung); echte Tastatur-/Screenreader-Bedienung.
- **Phase 5:** Test mit echten Schülerinnen und Schülern, um Texte, Tempo und Schwierigkeit zu prüfen.
- **ADR-006:** Entscheidung, ob 16 Bit pädagogisch bleiben und 32 Bit nur intern für die CPU kommen.

## 8. Technische Leitplanken (Stand Dezember 2026)

- Browser-only, statisch, ohne Backend/Konten; Fortschritt lokal in IndexedDB plus `localStorage`-Notfallkopie.
- Busse 1–16 Bit; LUT nur kombinatorisch bis 12 Eingangsbits; keine Gatterlaufzeiten, kein Tri-State.
- Vollständige Prüfung nur bis 10 Eingangsbits; darüber Stichproben und strukturierte Randfälle.
- DFF nur mit steigender Flanke, 1 Bit, kein Reset/Enable; kein Zyklus-/Snapshot-Modell.
- Kein RAM/CPU/Assembler/Compiler; 27 Level, 16 produzierte Bausteine, 5 aktive + 6 geplante Kapitel.
- Keine Cloud, kein Multiplayer, keine serverseitigen Analytics oder Noten.

Die ausführliche Fassung mit Phasenbezug steht in `plan.md` §0.6.
