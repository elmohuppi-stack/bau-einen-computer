# Roadmap

*Stand: 25. Dezember 2026.* Diese Datei legt fest, **was als Nächstes kommt und in welcher Reihenfolge**. Sie geht dem
Phasenplan in [plan.md](plan.md) vor; `plan.md` bleibt als Ideensammlung und Nachschlagewerk für Details.

## Wohin

> Jemand ab 14 baut im Browser einen Computer, vom Schalter bis zum eigenen Programm, und kann danach erklären, warum er
> funktioniert.

Drei Regeln, an denen wir jede Entscheidung messen:

1. **Verstehen zählt, nicht das Häkchen.** Jede Aufgabe erklärt am Ende, was man gerade gebaut hat.
2. **Neue Kapitel kommen vor großen Umbauten.** Umgebaut wird nur, was das nächste Kapitel wirklich braucht.
3. **Früh mit echten Jugendlichen testen**, nicht erst am Schluss.

## Zwei Spuren

| Spur | Frage | Für wen |
| --- | --- | --- |
| **Hauptweg: Logik** | Was braucht ein Computer, und warum reicht dafür NAND? | alle |
| **Tiefgang: Technik** | Wie baut man das wirklich, und wie wird es kleiner und schneller? | freiwillig |

- Erst verstehen, dann optimieren: Ein Tiefgang öffnet sich nach der Idee, die er vertieft.
- Nichts auf dem Hauptweg setzt einen Tiefgang voraus.
- Reparieren und Fehlersuchen gehören zum Hauptweg, in jedem Kapitel.

| Nach | Tiefgang |
| --- | --- |
| NAND | Vom Relais zum Transistor: NAND aus vier Transistoren, und warum AND in echter Technik mehr kostet |
| XOR | Weniger Gatter, weniger Transistoren |
| 4-Bit-Addierer | Warum der Übertrag bremst: vorausschauender Übertrag und Baumaddierer |
| ALU | Das Rechenwerk kleiner und schneller machen |

Weitere Tiefgänge (etwa zu Speicherzellen oder zum Takt) kommen mit den späteren Kapiteln.

## Methoden und Denkweisen

Das Spiel soll nicht nur Aufgaben stellen, sondern zeigen, **wie man sie angeht**. Das gehört zum Hauptweg. Jede Methode
bekommt eine kurze Aufgabe, in der man sie bewusst benutzt, und liegt danach als Karte zum Nachschlagen bereit.

| Methode | Frage dahinter | Erstmals bei |
| --- | --- | --- |
| Vorhersagen | Was erwarte ich, bevor ich es ausprobiere? | Relais (in Ansätzen gebaut) |
| Wahrheitstabellen vergleichen | In welchen Feldern unterscheiden sie sich? | erste Gatter |
| Einen Eingang festhalten | Was passiert bei a = 0, was bei a = 1? | Rätsel, Multiplexer |
| Zeile für Zeile bauen | Für welche Fälle soll eine 1 herauskommen? | nach AND, OR, NOT |
| Umformen | Geht dasselbe anders, etwa mit De Morgan? | OR, Optimieren |
| Kleinen Fall zuerst | Klappt es mit 1 Bit, bevor ich 4 baue? | Addierer |
| Zerlegen und wiederverwenden | Welches kleinere Problem wiederholt sich? | Addierer, ALU |
| Als Kasten behandeln | Was muss ich über das Innere nicht wissen? | Bausteine |
| Rückwärts denken | Was muss vor dem Ausgang anliegen? | Fehlersuche |
| Randfälle wählen | Welche Eingaben decken Fehler am ehesten auf? | Arithmetik |
| Abwägen | Was gewinne ich, was kostet es? | Größe und Tempo |
| Schritt für Schritt mitschreiben | Was ist der Zustand vor und nach dem Takt? | Gedächtnis, CPU |

Die Liste ist nicht vollständig. Neue Methoden kommen dazu, wenn ein Kapitel oder der Test mit Jugendlichen sie braucht.

**„Zeile für Zeile bauen“ ist zentral:** Damit entsteht aus jeder Wahrheitstabelle eine Schaltung. So erlebt man selbst,
warum NAND für alles reicht.

### Gut debuggen

1. **Nachstellen:** Bei welcher Eingabe geht es schief?
2. **Vergleichen:** Was sollte herauskommen, was kommt heraus? Welche Fälle stimmen?
3. **Vermuten:** Welcher Teil ist nur an den falschen Fällen beteiligt?
4. **Eingrenzen:** In der Mitte nachsehen, ob das Signal noch stimmt, und so den verdächtigen Teil halbieren.
5. **Eine Sache ändern**, nicht mehrere zugleich.
6. **Alles neu prüfen:** Ist etwas anderes kaputtgegangen?
7. **Erklären:** Was war die Ursache?

Die Reparaturaufgaben sind der Übungsplatz. Sie sollen diese Schritte nacheinander einführen.

### Kleine Wahrheitstafeln

- Bei zwei Eingängen wahlweise als **2×2-Feld** (a gegen b): Man sieht das Muster eines Gatters auf einen Blick.
- Beim Prüfen stehen Soll und Ist nebeneinander, abweichende Felder sind markiert. In Rätseln wird nichts markiert.
- Bei drei und vier Eingängen später als **KV-Diagramm**, im Technik-Tiefgang zum Vereinfachen.
- Für Busse bleibt die Liste.

## Überblick

| Etappe | Ergebnis für Spielende | Status |
| --- | --- | --- |
| 1. Verlässliches Fundament | Nichts geht verloren, nichts wird verraten | gebaut |
| 2. Verstehen statt abhaken | Jede Aufgabe erklärt sich, Denken lohnt sich | gebaut |
| Test mit Jugendlichen | Wir wissen, wo es wirklich hakt | offen, kein Halt: sobald sich jemand findet |
| 2a. Fehlersuche | Jedes Kapitel hat etwas zum Reparieren | gebaut |
| 2b. Denkwerkzeuge | Tafeln vergleichen, aus Tabellen bauen, gezielt debuggen | gebaut |
| 2c. Größe und Tempo | Schaltungen vergleichen, Tiefgang Addierer | gebaut (Tiefe; Übertrag voraus) |
| 2d. Transistoren | Sehen, woraus ein Gatter wirklich besteht | offen |
| 3. Gedächtnis | Die Schaltung merkt sich etwas (Kapitel 6) | gebaut |
| 4. Speicher | Viele Werte, über Adressen angesprochen (Kapitel 7) | offen |
| 5. CPU | Der Computer arbeitet Befehle ab (Kapitel 8) | offen |
| 6. Eigene Programme | Assembler und Endprojekt (Kapitel 9 und 11) | offen |
| Später: Hochsprache | Compiler als Glaskasten (Kapitel 10) | bewusst vertagt |

## Etappe 1: Verlässliches Fundament

- Das Rätsel verrät die Lösung nicht mehr über rot markierte Zeilen.
- „Mit Lösung“ bleibt bestehen, auch wenn man die Aufgabe verlässt und zurückkommt. Wer schon selbst gelöst hat, verliert
  weder diesen Status noch den eigenen Baustein, wenn er sich die Musterlösung ansieht.
- Ein unlesbarer Spielstand wird gesichert, bevor die App etwas Neues speichert.
- Löschen geht auch ohne Tastatur, „Neu beginnen“ gibt es in jeder Aufgabe.
- Gatterzahlen stimmen sofort, falsche Texte sind korrigiert.

**Fertig, wenn:** Tests decken Rätsel, Markierung und Sicherung ab, und der Ablauf ist im Browser geprüft.

## Etappe 2: Verstehen statt abhaken

- Nach jedem Erfolg erscheint das Prinzip, auch beim Rätsel.
- Kurze Vorhersagefrage vor dem Bauen, zuerst in etwa sechs Kernaufgaben. Überspringen ist erlaubt.
- Story und Hinweise überarbeiten: Sie stellen Fragen, statt den Bauplan vorzulesen.
- Die Hilfe zeigt vor dem ersten Prüfen keine Sollwerte.
- Binärzahlen: mindestens eine Aufgabe, in der man wirklich umrechnen muss.
- Negative Zahlen werden als negative Zahlen angezeigt; Überlauf wird thematisiert.
- Die Übersicht zeigt, was selbst gebaut, was aus der Musterlösung und was nur geliehen ist.
- Das sparsame XOR darf das eigene XOR ersetzen. Zusatzaufgabe: Addierer/Subtrahierer ohne zweites Rechenwerk.
- Steuereingänge der Multiplexer heißen überall `sel` und wirken gleich. Alte Spielstände müssen dabei weiter funktionieren.

**Fertig, wenn:** jede Aufgabe nach dem Lösen ihr Prinzip zeigt und kein Hinweis mehr die ganze Verdrahtung nennt.

## Test mit Jugendlichen (kein Halt, sobald sich jemand findet)

Drei bis fünf Personen ab 14 spielen, wir schauen zu und helfen nicht. Wir notieren: Wo bleiben sie hängen? Welche Texte
überspringen sie? Können sie ihr XOR danach erklären? Die Ergebnisse dürfen alles Folgende umwerfen.

Wir schieben den Test so früh ein, wie sich Leute finden. Er wartet nicht auf die Etappen 2a bis 2d. Sind diese da,
beobachten wir zusätzlich, ob jemand die Abzweige überhaupt nimmt.

## Etappe 2a: Fehlersuche

- Ein bis zwei Reparaturaufgaben je vorhandenem Kapitel (sechs insgesamt).
- Verschiedene Fehlerarten: vertauschte Leitungen, falsches Gatter, offener Eingang, verlorener Übertrag.
- Jede Aufgabe erklärt am Ende, wie man den Fehler eingrenzt.

**Fertig, wenn:** jedes der fünf Kapitel eine Reparaturaufgabe hat und jede kaputte Startschaltung im Test durchfällt.

## Etappe 2b: Denkwerkzeuge

- 2×2-Tafel bei zwei Eingängen, mit markierten Abweichungen.
- Methodenkarten zum Nachschlagen.
- Je eine Aufgabe zu „Vergleichen“, „Einen Eingang festhalten“ und „Zeile für Zeile bauen“.
- Die Reparaturaufgaben führen durch die Schritte beim Debuggen.

**Fertig, wenn:** jemand aus einer unbekannten Wahrheitstabelle mit zwei oder drei Eingängen selbst eine Schaltung baut.

## Etappe 2c: Größe und Tempo

- **Zwei Maße für jede Schaltung:** Größe (Zahl der Gatter) und Tiefe (wie viele Gatter ein Signal nacheinander
  durchläuft). Ohne die Tiefe sieht ein schnellerer Addierer genauso aus wie ein langsamer.
- Die Übersicht trennt Hauptweg und Tiefgang sichtbar.
- **Tiefgang Addierer:** den langen Weg des Übertrags sehen, Übertrag vorausschauend berechnen, Baumaddierer bauen.
  Er zeigt den Tausch: mehr Gatter, dafür weniger Tiefe. Deutlich wird das erst bei 8 oder 16 Bit.
- Optimierungsaufgaben mit Ziel für Größe oder Tiefe.
- Vorarbeit: Die Aufgaben nach Kapiteln auf mehrere Dateien verteilen.

**Fertig, wenn:** man zu einem eigenen Addierer beide Maße sieht und ein Baumaddierer messbar flacher ist.

## Etappe 2d: Transistoren

- **Modell:** Schalter auf Transistor-Ebene mit vier Zuständen: 0, 1, offen und Kurzschluss. Die Gatter-Simulation
  darüber bleibt, wie sie ist.
- **Aufgaben:** NOT, NAND und AND aus Transistoren, dazu eine kaputte Schaltung zum Reparieren.
- Der Vergleich mit den Relais aus Kapitel 1 ist der Einstieg.
- Transistoren werden vereinfacht als Schalter gezeigt; die Aufgabe sagt, was dabei fehlt.

**Fertig, wenn:** ein selbst gebautes NAND aus vier Transistoren die Prüfung besteht und „offen“ oder „Kurzschluss“
verständlich gemeldet werden.

## Etappe 3: Gedächtnis (Kapitel 6)

- **Vorarbeit:** Der Zustand bleibt beim Bearbeiten und Hineinschauen erhalten. Heute beginnt die Simulation dabei bei
  null, und ein ruhendes Latch kann dadurch zu schwingen anfangen.
- **Aufgaben:** Latch aus NAND, Flip-Flop kennenlernen, 1 Bit mit Schreibfreigabe, 4-Bit-Register, Zähler.
- Die Prüfung von Abläufen mit Takt gibt es in der Engine schon; sie braucht eine verständliche Anzeige.

**Fertig, wenn:** man einen Zähler gebaut hat und ihm beim Zählen zusehen kann.

## Etappe 4: Speicher (Kapitel 7)

- **Aufgaben:** Adresse entschlüsseln, zwei Register auswählen, kleiner Speicher aus Registern.
- Danach gibt es einen größeren fertigen Speicherbaustein. Er wird als eigenes Modell simuliert, nicht Gatter für Gatter.

**Fertig, wenn:** man einen Wert unter einer Adresse ablegt und wiederfindet, auch im großen Speicher flüssig.

## Etappe 5: CPU (Kapitel 8)

- Rechenbreite 16 Bit, das Maximum der Engine (Messung unten). Die 4-Bit-ALU wird dafür verbreitert.
- Leistungs-Check: Beim Start des Kapitels misst das Spiel kurz, wie schnell das Gerät simuliert. Danach schlägt es ein
  Tempo vor und weist auf langsamen Geräten auf eine kleinere Variante mit 8 Bit hin. Gesperrt wird nichts.
- Eigene, sehr kleine CPU mit wenigen Befehlen: laden, speichern, rechnen, springen, springen wenn null.
- **Aufgaben:** Befehlszähler, Befehl zerlegen, Steuerwerk, alles verbinden.
- Einzelschritt-Ansicht: Welcher Befehl läuft, welche Leitungen sind aktiv?

**Fertig, wenn:** ein vorgegebenes Programm auf der selbst gebauten CPU läuft.

## Etappe 6: Eigene Programme (Kapitel 9 und 11)

- Assembler als Glaskasten: Man sieht, wie aus einer Textzeile Bits werden.
- Endprojekt: ein eigenes kleines Programm auf dem eigenen Computer.

**Fertig, wenn:** jemand ein selbst geschriebenes Programm startet. Damit ist das Versprechen des Spiels eingelöst.

## Offene Entscheidungen

| Frage | Vorschlag | Spätestens vor |
| --- | --- | --- |
| Gehört ein Compiler dazu? | Erst nach Etappe 6 entscheiden | nach Etappe 6 |

## Entschieden

- **Alle Aufgaben bleiben frei wählbar.** Die Übersicht zeigt deutlich, was selbst gebaut und was geliehen ist.
- **CPU-Breite: was geht, also 16 Bit**, mit Leistungs-Check und Hinweis auf dem jeweiligen Gerät. Gemessen am
  25. Dezember 2026 in Node auf dem Entwicklungsrechner: Registersatz plus Addierer, vollständig in NAND zerlegt.

  | | 4 Register | 16 Register | 64 Register |
  | --- | --- | --- | --- |
  | 8 Bit | 23.000 Takte/s | 8.200 Takte/s | 1.900 Takte/s |
  | 16 Bit | 12.500 Takte/s | 4.100 Takte/s | 700 Takte/s |

  Zum Zuschauen reichen wenige Takte pro Sekunde. Nicht gemessen sind Browser, Zeichnen, Tablets und eine ganze CPU.
  Großer Speicher ist die eigentliche Grenze, deshalb bekommt er in Etappe 4 ein eigenes Modell.
- **Logik und Technik sind zwei Spuren** (siehe oben). Die Technik ist freiwillig.
- **Methoden gehören zum Hauptweg** und kommen deshalb vor dem Technik-Tiefgang.
- **Fehlersuche und Tiefgang kommen vor dem Gedächtnis-Kapitel.** Der Weg zur CPU rückt dafür nach hinten.

## Was wir vorerst nicht tun

Versionierte Bausteine, JSON-Format für Aufgaben, Worker, Konten, Bestenlisten, Mehrsprachigkeit. Jedes davon kommt nur,
wenn eine Etappe ohne es nicht fertig wird.
