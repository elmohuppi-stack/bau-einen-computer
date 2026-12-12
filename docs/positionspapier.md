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

1. **Durchsichtigkeit bis zum Relais.** Jeder Baustein lässt sich per Doppelklick öffnen, mit live laufenden Signalen. Selbst das NAND zeigt, aus welchen Relais es besteht.
2. **Lernen durch Fehlersuche.** Die Hilfe kommt in vier Stufen (Diagnose, Hinweis, Prinzip, Lösung). Die Diagnose benennt konkrete Dinge: „Der Ausgang zeigt immer 0“, „Die Schaltung verhält sich wie OR, gesucht ist XOR“.
3. **Aufgaben als Daten.** Jede Aufgabe besteht aus Beschreibung, Bausteinen und einer Prüfvorschrift. Neue Aufgaben, auch von Lehrkräften, lassen sich ohne neuen Programmcode schreiben.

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
- Ehrlicher Lernstand: Wer die Musterlösung lädt, bekommt die Aufgabe als „mit Lösung“ markiert und kann sie später neu versuchen.

**Schwächen**

- **Umfang.** Bisher sind Schalter, Gatter, Binärzahlen und Arithmetik umgesetzt. CPU, Assembler und Compiler fehlen noch. Das Versprechen des ganzen Weges ist erst erfüllt, wenn sie da sind.
- **Keine Gemeinschaft.** Kein Teilen von Lösungen, keine Bestenlisten, keine Werkstatt-Galerie.
- **Bedienkomfort.** Noch keine Mehrfachauswahl, kein Kopieren und Einfügen, keine Tastenkürzel für Duplikate.
- **Leistung.** Sehr große Schaltungen (viele Hundert Bausteine) sind noch nicht auf flüssiges Zeichnen getrimmt.
- **Kein begleitendes Lehrbuch.** Die Texte im Spiel erklären, aber ersetzen kein Buch.
- **Nicht mit echten Lernenden getestet.** Alle pädagogischen Annahmen sind bisher plausibel, nicht belegt.

## 6. Was das Projekt bewusst tut und lässt

**Tut:**

- Eine kleine, eigene 8-Bit-CPU statt eines nachgebauten Lehrbuch-Prozessors. Sie soll sich in einem Spiel ganz verstehen lassen.
- Assembler und Compiler als „Glaskasten“: Man sieht, wie aus Text Maschinencode wird, Schritt für Schritt.
- Aufgaben als Daten, damit Inhalte wachsen können, ohne die Engine anzufassen.
- Alles lokal: kein Konto, kein Server, Export und Import des Spielstands als Datei.

**Lässt (vorerst):**

- Kein Mehrspieler, keine Cloud, keine Werbung.
- Keine Nachbildung bestehender Lehrpläne.
- Kein vollständiger Ersatz für Logisim oder ein Hardwarepraktikum.
- Keine Bewertung für Noten. Fortschrittsübersichten für Klassen sind eine spätere Möglichkeit, aber nicht Teil des Kerns.

## 7. Offene Punkte

- Verhaltensmodelle für zustandsbehaftete Bausteine (Register, RAM), damit große Speicher schnell simuliert werden können.
- Unveränderliche Versionen selbst gebauter Bausteine, damit spätere Änderungen alte Schaltungen nicht brechen.
- Vorhersagefragen („Was passiert, wenn du 1 und 1 eingibst?“) vor dem Ausprobieren.
- Bedienkomfort und Leistung der Zeichenfläche.
- Test mit echten Schülerinnen und Schülern, um Texte, Tempo und Schwierigkeit zu prüfen.
