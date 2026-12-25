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

## Überblick

| Etappe | Ergebnis für Spielende | Status |
| --- | --- | --- |
| 1. Verlässliches Fundament | Nichts geht verloren, nichts wird verraten | gebaut |
| 2. Verstehen statt abhaken | Jede Aufgabe erklärt sich, Denken lohnt sich | gebaut |
| Haltepunkt: Test mit Jugendlichen | Wir wissen, wo es wirklich hakt | als Nächstes |
| 3. Gedächtnis | Die Schaltung merkt sich etwas (Kapitel 6) | offen |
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

## Haltepunkt: Test mit Jugendlichen

Drei bis fünf Personen ab 14 spielen, wir schauen zu und helfen nicht. Wir notieren: Wo bleiben sie hängen? Welche Texte
überspringen sie? Können sie ihr XOR danach erklären? Die Ergebnisse dürfen alles Folgende umwerfen.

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

## Was wir vorerst nicht tun

Versionierte Bausteine, JSON-Format für Aufgaben, Worker, Konten, Bestenlisten, Mehrsprachigkeit. Jedes davon kommt nur,
wenn eine Etappe ohne es nicht fertig wird.
