# Logic Factory – Plan: Pädagogik, Architektur und Durchsetzung

**Stand:** Dezember 2026
**Grundlage:** Projektreview (Dezember 2026), `README.md`, `docs/positionspapier.md`, Quellcode `src/**`
**Zweck:** Dieses Dokument legt die überarbeiteten pädagogischen Leitlinien, das architektonische Zielbild und den verbindlichen Plan zur Umsetzung fest. Es ist Arbeits- und Entscheidungsgrundlage, nicht Marketingtext.

> **Reihenfolge:** Was als Nächstes gebaut wird, steht in [ROADMAP.md](ROADMAP.md). Weicht dieser Plan davon ab, gilt die Roadmap.

**Leitsatz:** *Verstehen vor Erledigen. Ehrlichkeit vor Tempo. Ein robuster Kern vor vielen Kapiteln.*

---

## Inhalt

0. Ausgangslage und Positionierung
1. Pädagogische Prinzipien (P1–P12)
2. Pädagogische Konzepte
3. Architektonisches Zielbild
4. Durchsetzungsplan (Phasen, Arbeitspakete, Gates)
5. Backlog, Definition of Done, Risiken, KPIs
6. Offene Entscheidungen (ADRs)
7. Nächste konkrete Schritte
8. Anhang: Checklisten

---

## 0. Ausgangslage und Positionierung

### 0.1 Kurzbilanz

Die Engine ist der stärkste Teil des Projekts: deterministische Simulation, hierarchische Netze, Busse, LUT-Abkürzung, testbare Spezifikationen. In **Phase 0 und 1** wurden die gröbsten Integritäts- und Robustheitslücken geschlossen: Rätselverbot, Hilfe-Redaktion/Gating, Undo-/Assist-Invariante, Save-Validierung, Notfallkopie/Flush, ErrorBoundary sowie ESLint, Prettier und CI.

Verbleibende strukturelle Schwächen: Komponenten-Lebenszyklus (String-IDs, keine Versionierung), Diagnosemodell (Strings statt strukturierter Fehler), Prüfabdeckung (Stichproben oberhalb 10 Eingangsbits), UI-Zustand (denormalisiert), Skalierung (Main Thread, 16-Bit-Modell, LUT-Grenzen) und fehlende Speicher-/CPU-Modelle.

Der Plan folgt daraus: **erst Integrität und Schutznetz, dann pädagogischer Kern, dann Architektur-Refactor, dann Skalierung, zuletzt Content-Pipeline und Evidenz.**

### 0.2 Positionierung (Arbeitsthese, ADR-001)

Logic Factory wird als **geführter, interaktiver Kurs mit Spielelementen** positioniert – nicht als offene Sandbox und nicht als reines Spiel.

Konsequenzen:

- Der Lernpfad ist der Hauptmodus; die Freie Werkstatt ist ein Labor- und Vertiefungsmodus.
- Fortschritt misst Kompetenzen, nicht nur Häkchen.
- Fehler werden erklärt, nicht bestraft; Lösungen sind dosiert und kommentiert.
- Exploration bleibt möglich, ist aber nicht der Erfolgsmaßstab.

### 0.3 Zielgruppe und Nicht-Ziele

**Zielgruppe:** Schüler:innen ab ca. 14 Jahren ohne Vorwissen, Lehrkräfte als Begleitung, Selbstlerner als sekundäre Gruppe.

**Nicht-Ziele (vorerst):** Multiplayer, Cloud-Konten, Bestenlisten, serverseitige Analytics, Notenvergabe, vollständiger 32/64-Bit-CPU-Simulator, Mobile-First, Mehrsprachigkeit (Architektur wird aber vorbereitet).

### 0.4 Erfolgsversprechen

> Wer Logic Factory durcharbeitet, kann Schaltungen aus Alltagslogik herleiten, Fehler systematisch eingrenzen, eigene Bausteine wiederverwenden und erklären, warum ein Computer aus NAND-Gattern rechnen kann – und hat jede Ebene seines Computers selbst gebaut und gesehen.

### 0.5 Leitplanken

1. **Keine falschen Versprechen.** Jede Aussage im Spiel muss durch Mechanik gedeckt sein (z. B. NAND-Innenleben, „jede Aufgabe wird Baustein“).
2. **Verständnis ist das Erfolgskriterium**, nicht die grüne Wahrheitstabelle allein.
3. **Ehrlichkeit ist mechanisch abgesichert**, nicht nur beschriftet.
4. **Der Engine-Kern bleibt pur** (kein React, kein DOM, kein Storage) und wird über Tests abgesichert.
5. **Inhalte sind Daten**, Code ist Engine. Neue Aufgaben sollen ohne Engine-Änderung möglich sein.
6. **Barrierefreiheit ist Teil der Definition of Done**, nicht ein späterer Patch.
7. **Jede Verschlimmbesserung ist ein Rückschritt:** Bestehende 25 Level und Spielstände müssen weiter funktionieren.

### 0.6 Technische Leitplanken (Ist-Stand, Dezember 2026)

Diese Grenzen sind heute im Code wirksam. Sie sind teils bewusst, teils vorläufig; die Phase, die sie adressiert, steht in Klammern.

| Bereich | Aktueller Rahmen | Konsequenz / Phase |
|---|---|---|
| Plattform | Statische Browser-SPA, kein Backend, keine Konten, keine Laufzeit-Netzwerkzugriffe | Lokal und datenschutzfreundlich; kein Cloud-Sync (bewusst) |
| Busbreite | **1–16 Bit** (`MAX_WIDTH`), Importe werden geklemmt; Werte in `Int32Array`, LUT in `Uint16Array` | 32/64-Bit erst nach ADR-006 (Phase 4); nicht einfach `MAX_WIDTH` erhöhen |
| LUT | **≤ 12 Eingangsbits**, nur kombinatorisch, max. 4096 Einträge pro Ausgang | Sequenzielle Bausteine werden immer vollständig expandiert; RAM/CPU brauchen Verhaltensmodelle (Phase 4) |
| Hierarchie | **max. Tiefe 40**, Rekursion wird erkannt | Sehr tiefe/mutual rekursive Bausteine werden abgelehnt |
| Simulation | Keine Gatterlaufzeiten; SCC-Iterationslimit **64 + 4×Gatter**, `settle` **≤ 64 Runden** | Deterministisch, aber kein Timing-/Hardwaremodell; CPU braucht Zyklusmodell (Phase 4) |
| Takt | Nur **steigende Flanke**, 1-Bit `d/q`, `clk`-Label-Konvention | Kein Reset/Enable, keine fallende Flanke, keine mehreren Takt domänen |
| Prüfung | Vollständig nur **≤ 10 Eingangsbits**; darüber strukturierte Fälle (Produkt ≤ 500) + **300 geseedete Zufallsvektoren** | Keine formale Äquivalenz; Spec-IR/Property-Tests in Phase 3 |
| Sequenz-Tests | Schrittliste mit `set`/`clock`/`expect`; `clk` wird gepulst | Keine Timing-/Setup-/Hold-Prüfung |
| UI | Zoom 0,2–3, Raster 10 px, Undo **max. 200**, Tabelle **24 Zeilen** (nicht vollständig) bzw. bis **1024** (vollständig) | Keine Mehrfachauswahl, kein Copy/Paste, keine Virtualisierung |
| Persistenz | Save **v2**, ein Blob, IndexedDB v1 + `localStorage`-Notfallkopie (~5 MB), **400 ms** Debounce, kein Multi-Tab-Konfliktmanagement | Save v3/Backup/Report in Phase 5; Import ohne Größenlimit |
| Performance | Compile/LUT/Prüfung im **Main Thread**; LUT-Aufbau bis 4096 Simulationen; `runLevel` ca. **8–10 ms** bei den vorhandenen Leveln | Worker, Virtualisierung, Budgets in Phase 4 |
| Tests | **56 Tests in 9 Dateien**, Node/SSR; keine Browser-E2E-, Coverage- oder Performance-Gates | UI-/Property-Tests in Phase 3/5 |
| Inhalt | **25 Level**, **16** produzierte Bausteine, **2** optional, **5** aktive + **6** geplante Kapitel; Level/Solutions noch TS-Code | Content-Pipeline erst Phase 5; keine i18n |
| Nicht-Ziele | Multiplayer, Cloud, Konten, Analytics, Noten, 32/64-Bit-CPU, Gatterlaufzeiten, Tri-State | bewusst außerhalb des Rahmens |

**Was das für die Phasen bedeutet:**

- **Phase 2 (Pädagogik)** ändert keine Engine-Grenze; sie baut Lernziele, POE, Fehlkonzepte und Transfer auf dem bestehenden Modell auf.
- **Phase 3 (Architektur-Kern)** schließt Diagnose-, Versionierungs- und Spec-Lücken, hebt aber weder die 16-Bit- noch die Simulationsgrenze an.
- **Phase 4 (Skalierung)** ist der entscheidende Schritt für Speicher/CPU: memory-Primitive, Zyklusmodell, Snapshot/Restore, Worker. Die LUT bleibt kombinatorisch; 16 Bit bleiben bis zur Entscheidung ADR-006.
- **Phase 5 (Content/Evidenz)** macht Inhalte und Persistenz skalierbar; die Engine-Grenzen bleiben davon unberührt.

---

## 1. Pädagogische Prinzipien (P1–P12)

Die Prinzipien sind bewusst als überprüfbare Designregeln formuliert: Jedes hat eine Konsequenz im Produkt und einen Nachweis (Definition of Done).

### P1 – Verstehen statt Erledigen

- **Prinzip:** Der Abschluss eines Levels belegt, dass die Idee verstanden wurde, nicht nur, dass die Wahrheitstabelle zufällig stimmt.
- **Konsequenz:** Jedes Level erhält Lernziele (`know`/`do`/`explain`), mindestens eine Verständnis- oder Transferfrage und eine kurze Reflexion.
- **Nachweis:** 100 % der aktiven Level haben Lernziele; jedes Level hat mindestens eine Nicht-Bau-Evidenz (Vorhersage, Erklärung oder Transfer).

### P2 – Erst vorhersagen, dann bauen (Predict–Observe–Explain)

- **Prinzip:** Lernen beginnt mit einer Vermutung. Wer vorhersagt, verarbeitet das Ergebnis tiefer.
- **Konsequenz:** Vor dem ersten Prüfen fragt das Spiel: „Was erwartest du für 1 + 1?“ oder „Leuchtet L bei a=1, b=0?“. Danach beobachten, dann erklären.
- **Nachweis:** In mindestens der Hälfte der Level ist eine Vorhersage implementiert; die Auflösung zeigt Vorhersage vs. Realität.

### P3 – Fehlkonzepte sind Lernziele

- **Prinzip:** Typische Denkfehler (Carry verloren, Bits vertauscht, UND/ODER verwechselt, Bus als Leitung, offener Eingang) werden erwartet, benannt und gezielt aufgelöst.
- **Konsequenz:** Ein Fehlkonzept-Katalog wird zur Grundlage der Diagnose und des Aufgabenbaus; jede Kernaufgabe hat eine Gegenprobe.
- **Nachweis:** Mindestens 8 Fehlkonzepte sind mit Erkennung, Erklärtext und Übungsvariante hinterlegt; die Diagnose erkennt sie in Tests.

### P4 – Hilfe dosiert, Lösung zuletzt

- **Prinzip:** Hilfe ist ein Werkzeug, kein Abkürzungsmenü. Die Musterlösung ist die letzte Stufe und wird erklärt, nicht nur geladen.
- **Konsequenz:** Stufe 2 erst nach einem Versuch, Stufe 4 erst nach expliziter Entscheidung; die Lösung erscheint kommentiert (Schlüsselstellen, „warum“).
- **Nachweis:** Kein Sollwert-Leak bei `hideExpected`; Hilfe-Gating ist getestet; Lösung lädt mit Erklärung.

### P5 – Bauen, wiederverwenden, verstehen (Reifikation)

- **Prinzip:** Jeder selbst gebaute Baustein wird zum Werkzeug der nächsten Aufgabe. Das macht Abstraktion erfahrbar.
- **Konsequenz:** Konsequente `produces`-Kette; Lücken (Level ohne Baustein) werden begründet oder geschlossen; Bausteine bleiben unveränderlich und versioniert.
- **Nachweis:** Jedes Nicht-Bau-Level ist als Ausnahme dokumentiert; jede produzierte Komponente hat eine stabile Schnittstelle und ist in späteren Aufgaben nachweislich im Einsatz.

### P6 – Gläserner Kasten (Transparenz)

- **Prinzip:** Jede Schicht ist bis zum Relais sichtbar und live. Nichts ist „Magie“.
- **Konsequenz:** Drill-down bleibt für alle Bausteine mit Schaltung verfügbar; Primitives ohne Innenleben werden ehrlich als solche gekennzeichnet; das NAND-Innenleben entspricht der Spieler-Schaltung oder der Text wird angepasst.
- **Nachweis:** Kein UI-Text behauptet ein Innenleben, das nicht existiert; Drill-down erhält den Simulationszustand (kein Reset beim Hineinschauen).


### P7 – Transfer und Wiederholung

- **Prinzip:** Ein Konzept sitzt erst, wenn es auf eine neue Situation übertragen wird.
- **Konsequenz:** Nach dem Lösen folgen 1–2 Varianten (andere Breite, vertauschte Operanden, Reparatur), später Wiederholungsaufgaben aus früheren Bausteinen.
- **Nachweis:** Für die Schlüsselbausteine (NOT, AND, OR, XOR, HA, FA, ADD4, MUX4, ALU4) existiert je eine Transfervariante; optionaler Meisterschaftspfad.

### P8 – Sprache, Rhythmus, kognitive Last

- **Prinzip:** Kurze Schritte, klare Begriffe, sichtbare Struktur. Fachsprache wird eingeführt, nicht vorausgesetzt.
- **Konsequenz:** Story in 2–3 kurze Abschnitte oder Schritte; Glossar mit Tooltips; ein Schaubild pro Kapitel; keine Textwand vor der ersten Interaktion.
- **Nachweis:** Jede Story-Seite ≤ 120 Wörter; alle Fachbegriffe im Glossar; Lesbarkeitstest mit 3 Personen.

### P9 – Ehrlicher Lernstand

- **Prinzip:** Wer Hilfe nutzt, verliert keine Würde, aber der Lernstand bleibt wahr. „Ohne Lösung“ muss ohne Lösung bedeuten.
- **Konsequenz:** `assisted` ist mechanisch robust (Undo, Neustart, Import), Lösungserkennung markiert auch kopierte Lösungen; Fortschritt zeigt Kompetenzen getrennt von Erledigung.
- **Nachweis:** Integritätstests für Laden/Neustart/Undo/Import; kein Weg führt zu „ungelöst markiert“ mit Musterlösung.

### P10 – Zugänglich für alle

- **Prinzip:** Bedienbarkeit ist kein Bonus. Wer den Editor nicht mit der Maus bedienen kann, ist ausgeschlossen.
- **Konsequenz:** Tastaturbedienung für Kernaktionen, Fokusmanagement in Dialogen, ARIA für Statusmeldungen, Farbe nie als einziger Informationsträger, ausreichende Kontraste.
- **Nachweis:** Kernfluss (Level öffnen, Bauteil setzen, verdrahten, prüfen, Hilfe) ist per Tastatur möglich; axe-Prüfung ohne kritische Befunde.

### P11 – Autonomie und Exploration

- **Prinzip:** Nach der Führung kommt die Freiheit. Die Werkstatt belohnt Neugier, ohne den Lernpfad zu verwässern.
- **Konsequenz:** Sandbox ist klar als Labor gekennzeichnet; freigeschaltete Bausteine werden dort angeboten; eigene Bausteine sind versioniert und teilbar (Export).
- **Nachweis:** Sandbox-Palette respektiert Freischaltungen (oder ist explizit „alles erlaubt“); eigene Bausteine können exportiert/importiert werden.

### P12 – Evidenz und Iteration

- **Prinzip:** Pädagogische Annahmen werden überprüft, nicht geglaubt.
- **Konsequenz:** Kleine formative Evaluation, Beobachtungsleitfaden, lokale Fortschrittsberichte; Änderungen werden anhand von Beobachtungen priorisiert.
- **Nachweis:** Mindestens eine Evaluationsrunde mit 5–10 Lernenden ist dokumentiert; daraus abgeleitete Änderungen sind im Changelog.


---

## 2. Pädagogische Konzepte

### 2.1 Lernziel- und Kompetenzmodell

Jedes Level erhält ein explizites Lernzielmodell. Es steuert Hilfe, Prüfung, Fortschritt und spätere Berichte.

```ts
// levels/types.ts (Ziel)
export interface LevelObjectives {
  know: string[];    // Begriffe/Prinzipien, die erklärt werden können
  do: string[];      // Handlungen, die beherrscht werden
  explain: string[]; // Warum-Fragen, die beantwortet werden können
  misconceptions?: string[]; // IDs aus dem Fehlkonzept-Katalog
}

export interface Reflection {
  prompt: string;
  sampleAnswer: string;
}

export interface Prediction {
  prompt: string;
  choices?: { label: string; correct: boolean }[];
  expected: string; // Erklärtext nach dem Prüfen
}
```

**Anzeige:** Im Intro-Modal ein Abschnitt „Das lernst du“ mit drei kurzen Bullets; nach dem Lösen eine Karte „Kann ich erklären?“ mit `explain`-Frage und Reflexionsfeld.

**Fortschritt:** Statt nur `x/25` zusätzlich „Kompetenzen“ (z. B. „Gatter aus NAND“, „Busse zerlegen“, „Fehler eingrenzen“), die sich aus den Lernzielen der gelösten Level ableiten.

### 2.2 Predict–Observe–Explain (POE)

**Ablauf pro Level:**

1. **Predict:** Eine Frage mit 2–4 Antwortoptionen vor dem Bauen, z. B. „Was ergibt 1 + 1 im Halbaddierer?“. Die Antwort wird gespeichert.
2. **Observe:** Der Spieler baut und prüft; das Ergebnis wird mit der Vorhersage verglichen.
3. **Explain:** Nach dem Prüfen erscheint der `expected`-Text und eine freie Kurzantwort: „Warum ist das so?“ (Optional, nicht blockierend.)

**UI:** Neue Komponente `src/ui/Prediction.tsx`, eingebunden im Intro-Modal oder als schmale Karte über der Werkstatt. Ergebnis in `SaveState.pedagogy` speichern (`predictions: Record<levelId, { choice: number; correct: boolean }>`). Kein Zwang: Überspringen ist erlaubt, wird aber nicht als Evidenz gewertet.

**Wichtig:** Vorhersagen dürfen keine Sollwerte der Wahrheitstabelle verraten, wenn `hideExpected` gilt.

### 2.3 Fehlkonzept-Katalog und Diagnose v2

Der Katalog ist die Brücke zwischen Lernzielen, Hilfe und Aufgabenbau. Start mit acht Fehlkonzepten:

| ID | Fehlkonzept | Erkennung (Beispiel) | Erklärung | Übungsvariante |
|---|---|---|---|---|
| MC-CARRY | Übertrag vergessen | Summe stimmt ohne Carry, cout falsch | „Jede Stelle gibt ihren Übertrag an die nächste weiter.“ | 7+1, 15+1 mit Reparatur |
| MC-SWAP | Bits vertauscht gebündelt | Muster bei 2er-/4er-Werten | „Teiler/Bündler nummerieren von unten (Bit 0 = Wert 1).“ | Bündler-Reihenfolge reparieren |
| MC-GATE | UND/ODER verwechselt | `GATES2`-Tabelle | „UND braucht beide, ODER reicht einer.“ | Wahrheitstabelle zuordnen |
| MC-BUS | Bus als einzelne Leitung | nur ein Ausgang reagiert / Breitenfehler | „Ein Bus ist ein Bündel; erst der Teiler macht Bits daraus.“ | 4-Bit-Zahl auf Lampen |
| MC-OPEN | Offener Eingang als Fehler | Eingang unverbunden, Ausgang konstant | „Ein offener Eingang ist 0 – aber meist ein Denkfehler.“ | Offene Eingänge finden |
| MC-CONST | Ausgang konstant | `diagnose` „zeigt immer …“ | „Ein konstanter Ausgang heißt: Signal kommt nicht an.“ | fehlende Leitung finden |
| MC-TWOS | Zweierkomplement als Vorzeichenbit | Negieren falsch für 0/8 | „−a = (NICHT a) + 1, nicht nur Vorzeichen umdrehen.“ | 0, 1, 8 negieren |
| MC-FLOW | Rückkopplung/Schwingung | `sim.stable === false` | „Eine Schleife ohne Ruhezustand schwingt; ein Latch braucht zwei stabile Zustände.“ | Latch vs. Oszillator |

**Umsetzung:**

- `src/levels/misconceptions.ts` mit IDs, Titeln, Erklärtexten und optionalen Prüffunktionen.
- `src/levels/diagnose.ts` liefert `Diagnosis { id, levelId, evidence }[]` statt nur Strings. Die UI entscheidet über die Darstellung.
- Jede Erkennung hat einen Testfall in `src/levels/diagnose.test.ts` (falsche Schaltung → erwartete ID).
- Neue Level oder Transfervarianten referenzieren `misconceptions` in den Objectives.

**Grenze:** Diagnose bleibt heuristisch. Sie behauptet nie „du hast X nicht verstanden“, sondern „deine Schaltung verhält sich wie …; das deutet auf … hin“.

### 2.4 Hilfe-System v2

**Stufen und Gating:**

| Stufe | Inhalt | Freigabe |
|---|---|---|
| 1 | „Wo ist der Fehler?“ (Diagnose) | nach dem ersten fehlgeschlagenen Prüfen automatisch |
| 2 | Konkreter Hinweis zur Verbindung | nach Stufe 1 oder manuell nach einem Versuch |
| 3 | Prinzip/Erklärung | nach Stufe 2 |
| 4 | Kommentierte Musterlösung | nach expliziter Bestätigung („Ich möchte die Lösung sehen“) |

**Kommentierte Lösung:** Statt nur `setCircuit(cloneCircuit(level.solution))` werden ein bis drei `SolutionNote`s angezeigt („Hier wird der Übertrag weitergereicht“, „Dieser Bündler fasst die Summenbits zusammen“). Datenmodell: `solutionNotes: { nodeId?: string; wireId?: string; text: string }[]` im Level. Die UI hebt die genannten Elemente hervor.

**Vergleich:** Nach dem Laden der Lösung kann der Spieler „Meine Schaltung vergleichen“ wählen; Unterschiede werden strukturell (nicht positionell) gegenübergestellt. Das fördert Reflexion statt Copy-Paste.

**Kein Leak:** Bei `hideExpected` werden in allen Stufen keine Sollwerte genannt; Diagnosetexte arbeiten mit „stimmt hier nicht“ statt „soll 1 sein“.

### 2.5 Mastery-Loop und Transfervarianten

Nach dem Lösen eines Pflichtlevels wird eine freiwillige Vertiefung angeboten:

- **Variante A (gleiche Idee, andere Zahlen/Breite):** z. B. ADD4 → ADD8, MUX4 → MUX8.
- **Variante B (Reparatur):** eine fehlerhafte Lösung finden.
- **Variante C (Erklärung):** „Warum funktioniert das?“ mit Musterantwort.

**Technik:** Varianten sind eigene Level mit `variantOf: levelId` und `optional: true`; sie erben Spec/Palette und überschreiben IO/Breiten. Die Karte zeigt „Vertiefung“ statt „Zusatz“.

**Spaced Repetition (später):** Nach Abschluss eines Kapitels werden 1–2 kurze Wiederholungsaufgaben aus früheren Bausteinen angeboten. Kein Zwang, keine Bestrafung.


### 2.6 Sprache: Glossar, Tooltips, Story-Chunking

- **Glossar:** `src/levels/glossary.ts` mit Begriff, Kurzdefinition, Beispiel, Kapitel. Begriffe im Fließtext werden als Tooltip/Inline-Link gerendert (`src/ui/Glossary.tsx`).
- **Story-Chunking:** `story: string[]` bleibt, aber jede Seite max. 120 Wörter; längere Inhalte werden in Schritte mit „Weiter“-Button zerlegt (Modal-Pagination).
- **Schaubilder:** Pro Kapitel ein statisches SVG (Stromkreis, NAND-Innenleben, Bus/Bündler, Addiererkette, ALU-Datenfluss). Ablage in `public/diagrams/`.
- **Konsistenz:** Einheitliche Begriffe (Schalter, Lampe, Leitung, Bus, Teiler, Bündler, Übertrag). Synonyme werden vermieden oder im Glossar erklärt.
- **Vereinfachungen markieren:** Ein aufklappbarer Kasten „Was ist hier vereinfacht?“ pro Kapitel (z. B. JOIN als ODER, offener Eingang = 0, keine Gatterlaufzeiten).

### 2.7 Reflexion und Portfolio

- **Reflexion:** Nach dem Lösen eine optionale Kurzantwort („Erkläre in einem Satz, warum …“). Antworten werden lokal gespeichert (`SaveState.pedagogy.reflections`), nicht bewertet, aber im Fortschrittsbericht exportiert.
- **Portfolio:** Die Bibliothek zeigt nicht nur Bausteine, sondern auch „Was ich damit gebaut habe“ (Level-Referenzen) und die zugehörigen Lernziele. Das macht den eigenen Fortschritt sichtbar.
- **Kein Zwang:** Reflexion ist freiwillig; sie blockiert nie den nächsten Level.

### 2.8 Fortschritt und optionaler lokaler Bericht

- **Fortschrittsansicht:** Neben `x/25` drei Dimensionen: Pflichtlevel, Kompetenzen, Vertiefungen. `assisted` bleibt sichtbar, aber getrennt („mit Lösung“).
- **Lokaler Bericht:** „Fortschritt exportieren“ erzeugt eine lesbare Datei (JSON/Markdown) mit Levelstatus, Lernzielen, Vorhersagen, Reflexionen, `assisted` und Bausteinen. Kein Server, kein Konto.
- **Datenschutz:** Alles bleibt lokal; der Bericht wird nur auf ausdrückliche Aktion erzeugt.

### 2.9 Level-Blueprint und Content-QA

Jedes neue Level folgt einem Blueprint (Details in `docs/level-authoring.md`):

1. **Lernziele** (`know`/`do`/`explain`, optional `misconceptions`).
2. **Story** (≤ 3 Abschnitte, Glossarbegriffe verlinkt).
3. **Ziel** in einem Satz, ohne Lösung zu verraten.
4. **IO, Spec, Palette** (nur freigeschaltete Bausteine).
5. **Vorhersage** (optional, bei Kernleveln Pflicht).
6. **Hinweis, Prinzip, kommentierte Lösung.**
7. **Transfervariante** (bei Schlüsselbausteinen Pflicht).
8. **Tests:** Musterlösung besteht; typische Fehlvariante fällt durch; Diagnose erkennt die intendierte Fehlkonzept-ID; Paletten-IDs existieren; Startschaltung ist lösbar.

**Content-QA-Checkliste** (Auszug):

- [ ] Kein Sollwert-Leak bei `hideExpected`.
- [ ] Keine verbotenen Bausteine in der Palette (z. B. `MYSTERY` in der Rätselaufgabe).
- [ ] Alle Begriffe im Glossar.
- [ ] `produces`-Schnittstelle stabil und dokumentiert.
- [ ] Level-Karte verrät das Produkt nicht vor dem Lösen (bei Rätseln).
- [ ] Deutsche Rechtschreibung/Grammatik geprüft.
- [ ] Barrierefreiheit: Alternative zu Farbe, Tooltip auch per Tastatur erreichbar.

### 2.10 Barrierefreiheits-Konzept (Kurzfassung)

- **Tastatur:** Fokusreihenfolge in Palette/Canvas/Seitenleiste; Bauteil per Enter platzieren; Pins per Tastatur auswählen und verbinden; Delete/Backspace mit Fokusprüfung; Escape schließt Dialoge.
- **Dialoge:** `role="dialog"`, `aria-modal`, Fokus-Trap, Rückgabe des Fokus, Escape.
- **Status:** `aria-live="polite"` für Toast/Banner/Prüfergebnis.
- **Farbe:** Zusätzlich zu Gelb/Grau Symbole/Text („1“/„0“, „an“/„aus“), Muster für Leitungen, Kontrast ≥ WCAG AA.
- **Canvas:** Nicht nur SVG-Zeichnung; eine alternative Listenansicht („Verbindungen“) ermöglicht Prüfen und Löschen ohne Maus.
- **Sprache:** `lang="de"` ist gesetzt; Fachbegriffe werden erklärt.


---

## 3. Architektonisches Zielbild

### 3.1 Leitprinzipien der Architektur

1. **Pure Core / Imperative Shell.** `src/engine/**` bleibt frei von React, DOM, IndexedDB und UI-Texten. Die UI übersetzt Diagnosen und Zustände.
2. **Strukturierte Diagnostik statt Strings.** Compiler, Prüfer und Bibliothek liefern `Diagnostic`-Objekte mit Code, Ort und Parametern. Deutsche Texte entstehen in der UI.
3. **Unveränderliche, versionierte Bibliothek.** Komponenten haben eine stabile Identität und Schnittstelle; Ersetzen ist ein neuer Eintrag, kein stilles Überschreiben.
4. **Explizite Maschine/Session.** Simulation wird als `Machine` mit `step`, `snapshot`, `restore` modelliert; UI hält keinen impliziten Zustand in Memos.
5. **Inhalte sind Daten.** Level, Lösungen, Lernziele, Vorhersagen, Glossar und Fehlkonzepte liegen in einem validierten Schema; Engine-Änderungen sind für neue Aufgaben nicht nötig.
6. **Worker-Grenze.** Kompilieren, LUT-Aufbau und Prüfen laufen perspektivisch außerhalb des Render-Threads; die UI bekommt Snapshots/Ergebnisse.
7. **Validierter Speicher.** Save-Schema, Migrationen und Backups sind explizit; Fehler werden sichtbar, nie still verschluckt.
8. **Illegale Zustände unmöglich machen.** Keine optionalen ABI-Felder ohne Prüfung, keine String-Kollisionen in Pfad-Keys, keine impliziten Spin.

### 3.2 Zielbausteine im Überblick

| Modul | Verantwortung | Heute |
|---|---|---|
| `engine/diagnostics.ts` (neu) | `Diagnostic`, Codes, Schweregrade, Orte | `errors: string[]` |
| `engine/library.ts` (neu) | Snapshot, Versionen, Interface-Validierung, Auflösung | String-IDs; Import-Validierung und Primitives-Schutz vorhanden, Versionierung offen |
| `engine/spec/` (neu) | Spec-IR, Parser, Typprüfung, Äquivalenzprüfung | String-Ausdrücke, `compileExpr` |
| `engine/session.ts` (neu) | `Machine`, Snapshot/Restore, Takt, Step-Debug | `Simulation` mutabel |
| `engine/primitives.ts` | Registry `comb / clocked / memory / wiring` | statisches Record |
| `engine/memory.ts` (neu) | Verhaltensmodelle RAM/ROM/Register/Zähler | fehlt |
| `engine/worker.ts` (neu) | Message-Protokoll für Compile/Check | fehlt |
| `levels/schema.ts`, `levels/loader.ts` (neu) | Level-Schema, Validierung, Laden | TS-Modul, Code-Lösungen |
| `levels/misconceptions.ts` (neu) | Fehlkonzept-Katalog | `GATES2` in `diagnose.ts` |
| `storage/db.ts` | Save v3, Validierung, Backup, Flush | v2 validiert, `savedAt`, Notfallkopie/Flush, Warnungen; v3 offen |
| `ui/workspaceReducer.ts` (neu) | Commands, Undo/Redo, Session-Lifecycle | States/Refs verstreut |
| `ui/Prediction.tsx`, `ui/Reflection.tsx`, `ui/Glossary.tsx` (neu) | Pädagogische UI | fehlt |

**Wichtig:** Die bestehenden Dateien bleiben zunächst bestehen. Die neuen Module werden schrittweise eingeführt (Strangler-Pattern), damit die 25 Level und der Spielstand durchgehend funktionieren.


### 3.3 Ziel-Datenmodelle (kompakt)

**Diagnostik**

```ts
export type Severity = 'error' | 'warning' | 'info';
export type DiagnosticCode =
  | 'E_UNKNOWN_TYPE' | 'E_SELF_CONTAINED' | 'E_WIDTH_MISMATCH'
  | 'E_MULTIPLE_DRIVERS' | 'E_DANGLING_PIN' | 'E_MISSING_PORT'
  | 'E_UNSTABLE' | 'E_TOO_DEEP' | 'W_OPEN_INPUT' | 'W_FORBIDDEN_TYPE';

export interface Diagnostic {
  code: DiagnosticCode;
  severity: Severity;
  nodeId?: string;
  wireId?: string;
  pin?: { dir: 'i' | 'o'; index: number };
  path?: string[];
  params?: Record<string, string | number>;
}
```

**Bibliothek und Versionierung**

```ts
export interface ComponentVersion {
  id: string;       // z. B. "ADD4"
  version: string;  // Inhalts-Hash, z. B. "sha256:ab12…"
  def: ComponentDef;
  createdAt: string;
}

export interface ComponentRef { id: string; version?: string; }

export interface LibrarySnapshot {
  resolve(ref: ComponentRef): ComponentVersion | undefined;
  latest(id: string): ComponentVersion | undefined;
  withAdded(def: ComponentDef): LibrarySnapshot;
}
```

Regeln: Schnittstellen (Ports, Breiten, Reihenfolge) sind unveränderlich; eine neue Implementierung erhält eine neue Version. Alte Versionen bleiben auflösbar. `Circuit.nodes[i].typeVersion?` pinnt optional; fehlt sie, wird beim Laden auf die aktuelle Version aufgelöst und beim nächsten Speichern gepinnt.

**Spezifikation (IR)**

```ts
export type Expr =
  | { kind: 'const'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '~' | '!' | '-'; arg: Expr }
  | { kind: 'binary'; op: string; left: Expr; right: Expr }
  | { kind: 'ternary'; cond: Expr; then: Expr; else: Expr };

export type Spec =
  | { type: 'comb'; outputs: Record<string, Expr> }
  | { type: 'seq'; steps: SeqStep[] };
```

Validierung beim Laden: alle Ausgänge definiert, nur bekannte Variablen, Breiten passen, Tiefe begrenzt. Prüfung: bei ≤ 20 Eingangsbits Äquivalenz per BDD/Truth-Table; sonst strukturierte Vektoren + Property-Tests.


**Maschine/Session**

```ts
export interface MachineSnapshot { values: Int32Array; clkLast: Uint8Array; cycle: number; }

export interface Machine {
  settle(inputs: Map<string, number>): boolean;
  step(edge: 'low' | 'high'): void;
  snapshot(): MachineSnapshot;
  restore(s: MachineSnapshot): void;
  valueOf(key: string): number | undefined;
  readonly diagnostics: Diagnostic[];
}
```

**Primitive-Registry**

```ts
export interface PrimitiveSpec {
  def: ComponentDef;
  kind: 'comb' | 'clocked' | 'memory' | 'wiring';
  eval?: (ins: number[], out: number[]) => void;
  clock?: (state: MachineState, ins: number[], out: number[]) => void;
  behavior?: 'lut' | 'expand' | 'model';
}
```

**Level-Definition (JSON-Schema, Auszug)**

```json
{
  "id": "xor",
  "chapter": "gates",
  "title": "XOR – entweder oder",
  "objectives": { "know": ["XOR"], "do": ["aus NAND bauen"], "explain": ["warum ungleich"] },
  "io": { "inputs": [{ "name": "a", "width": 1 }], "outputs": [{ "name": "out", "width": 1 }] },
  "spec": { "type": "comb", "outputs": { "out": "a ^ b" } },
  "palette": ["NAND", "NOT", "AND", "OR"],
  "prediction": { "prompt": "Was ergibt 1 XOR 1?", "choices": [{ "label": "0", "correct": true }, { "label": "1", "correct": false }] },
  "solution": { "nodes": [], "wires": [] },
  "solutionNotes": [{ "nodeId": "s3", "text": "Dieses AND prüft, ob beide 1 sind." }],
  "produces": { "id": "XOR", "name": "XOR", "description": "…" },
  "misconceptions": ["MC-GATE"],
  "optional": false
}
```

**Save v3 (Auszug)**

```ts
export interface SaveV3 {
  version: 3;
  completed: string[];
  assisted: string[];
  pedagogy: {
    predictions: Record<string, { choice: number; correct: boolean }>;
    reflections: Record<string, string>;
  };
  library: Record<string, ComponentVersion>;
  drafts: Record<string, Circuit>;
  sandbox: Circuit | null;
  meta: { createdAt: string; updatedAt: string; appVersion: string };
}
```


### 3.4 Migrationsstrategie (ohne Bruch)

**Grundsatz:** Jede Phase ist einzeln auslieferbar; die 25 Level und bestehende Spielstände müssen weiter funktionieren.

**Ist-Stand:** Save v2 mit Schema-Validierung, `savedAt`, synchroner `localStorage`-Notfallkopie, `pagehide`-Flush und Ladewarnungen. Save v3 ist Ziel von Phase 5. Die 16-Bit-, LUT- und Simulationsgrenzen aus §0.6 bleiben in Phase 3 unverändert.

1. **Save v2 → v3**
   - `migrate` erkennt v2 und verpackt Bibliothekseinträge in `ComponentVersion` (`version: "legacy"`), ohne Verhalten zu ändern.
   - Drafts/Sandbox werden gegen `isCircuit` validiert; ungültige Einträge werden verworfen und im UI gemeldet („Ein Zwischenstand war beschädigt“).
   - Vor der Migration wird der alte Rohzustand als Backup gespeichert (`save:v2-backup`), damit nichts unwiederbringlich verloren geht.
   - Unbekannte IDs in `completed`/`assisted` werden ignoriert, aber nicht gelöscht.

2. **Bibliothek ohne Version → versioniert**
   - Erste Stufe: Interface-Validierung (`inputNodes`/`outputNodes` müssen vollständig sein, Ports/Breiten konsistent); fehlerhafte Defs werden abgelehnt.
   - Zweite Stufe: Inhalts-Hash (`version`), `ComponentRef.version`; alte Schaltungen bleiben auf `legacy`/Hash gepinnt. Überschreiben erzeugt eine neue Version.
   - `App` mischt Primitives **nach** der Nutzerbibliothek, damit Primitives nicht überschreibbar sind.

3. **Engine-Refactor (Strangler)**
   - `compile` liefert zunächst zusätzlich `diagnostics`, behält aber `errors`/`badWires` als Kompatibilitätsfelder.
   - `Simulation` bleibt als Fassade bestehen; `Machine` wird darunter eingeführt.
   - Feature-Flags in `src/config.ts` (z. B. `useSpecIR`, `useWorker`, `useVersionedLibrary`) für schrittweise Aktivierung.

4. **Level-Code → Level-Daten**
   - `buildSolution` bleibt als Dev-Werkzeug; ein Converter (`scripts/export-levels.ts`) erzeugt JSON aus den vorhandenen Lösungen.
   - Der Loader unterstützt während der Übergangszeit beide Quellen (TS und JSON); nach vollständiger Migration ist TS nur noch Typquelle.
   - `validateLevels()` läuft in CI und beim App-Start im Dev-Modus.

5. **Sicherheitsnetz**
   - Golden-Tests: alle 25 Musterlösungen bestehen; typische Fehlvarianten fallen durch; Save-Fixtures (v1, v2, korrupt) werden geladen.
   - Snapshot der Level-Metadaten (IDs, IO, Palette, Produkte) als Test, damit Content-Änderungen bewusst erfolgen.

### 3.5 Testarchitektur

| Ebene | Werkzeug | Inhalt |
|---|---|---|
| Unit Engine | Vitest | Netze, SCC, Busse, LUT-Äquivalenz, DFF, Diagnostik |
| Property | Vitest + fast-check | Compile-Shortcut vs. Full-Expansion, Spezifikation vs. Referenzmodell |
| Level-Katalog | Vitest | Musterlösungen, Fehlvarianten, Paletten, `produces`-Kette, Verbotstypen |
| Storage | Vitest | Migration v1/v2/v3, korrupte Fixtures, Backup |
| UI-Logik | Vitest + Reducer-Tests | Undo/Redo, `assisted`, `checked`-Invalidierung, Help-Gating |
| UI-A11y | jsdom + axe | Dialoge, Fokus, ARIA, Tastaturpfade |
| E2E (optional) | Playwright | Ein Level komplett bauen, prüfen, speichern, neu laden |
| Performance | Vitest-Bench + Budget | `runLevel` p95, Kompilierzeit, Tabellenrender |

**Regeln:** Jede neue Diagnose hat einen Test; jeder neue Fehlkonzept-Eintrag hat einen Erkennungstest; jede neue Phase hat ein Golden-Szenario.

### 3.6 Performance- und Skalierungsentscheidungen

- **Ist-Baseline (Dez 2026):** `runLevel` ca. 8–10 ms bei ADD4/ADD16/ALU4; Compile, LUT und Prüfung laufen im Main Thread; LUT-Aufbau bis 4096 Simulationen pro Baustein; vollständige Tabelle bis 1024 Zeilen; Bundle ca. 320 kB JS / 102 kB gzip.
- **Ziele:** Kompilieren ≤ 20 ms p95 bei ~1.000 Gattern; `runLevel` ≤ 25 ms p95 auf Referenzgerät; sichtbare Tabellenzeilen ≤ 16 ms Renderzeit; LUT-Aufbau nicht im Render-Thread.
- **Worker:** Noch nicht vorhanden. Zuerst `compile` + `runSpec` auslagern; die UI sendet Circuit + Lib-Snapshot und erhält `Compiled`/`Report` + Pin-Werte. LUT-Caches leben im Worker (Phase 4).
- **Tabellen:** Standardmäßig max. 24 Zeilen (fehlerhafte zuerst), außer vollständige Tabellen (bis 1024 Zeilen); Virtualisierung/„alle anzeigen“ ist offen.
- **Canvas:** `React.memo` für `NodeView`, Pfad-Caching für Leitungen, Rendering nur des sichtbaren Bereichs; `structureKey` durch billige Signatur ersetzen.
- **Breiten:** 16 Bit sind heute die harte Modellgrenze. ADR-006 entscheidet, ob 16 Bit pädagogisch bleiben und 32 Bit nur intern für die CPU kommt. Eine Erhöhung von `MAX_WIDTH` allein reicht nicht: Split/Merge, LUT-Arrays, UI-Optionen, Import-Validierung und Tests müssen mit.
- **Speichermodelle:** RAM/ROM/Register als `memory`-Primitive mit `clock`-Hook; keine LUT-Expansion für Speicher. 256 B RAM muss in Echtzeit bedienbar bleiben. Diese Modelle fehlen heute und sind Voraussetzung für die Kapitel 6+ (Phase 4).

### 3.7 Bewusste Abgrenzung

- Kein vollständiger Hardware-Simulator mit Gatterlaufzeiten; das didaktische Modell bleibt „sofort, aber deterministisch“.
- Kein `eval` und keine Codeausführung aus Aufgaben; Spec-IR bleibt die Grenze.
- Keine serverseitige Speicherung; Fortschritt bleibt lokal und exportierbar.
- Keine Bewertung von Reflexionstexten durch KI oder Server; sie sind Lernbelege, keine Noten.


---

## 4. Durchsetzungsplan

### 4.1 Phasenübersicht

| Phase | Dauer | Ergebnis | Gate |
|---|---|---|---|
| 0 – Schutznetz | 1 Woche | Kein White Screen, validierter/gefluschter Speicher, CI + Lint + Format, Tests gesplittet | Korrupte Saves werden abgefangen; CI (Lint/Format/Tests/Build) grün |
| 1 – Lern-Integrität | 1 Woche | Rätsel nicht umgehbar, keine Sollwert-Leaks, Undo/Assist robust, Hilfe dosiert | Integritätstests + manuelle Checkliste |
| 2 – Pädagogischer Kern | 2 Wochen | Lernziele, POE, Fehlkonzepte, Transfer, Glossar, kommentierte Lösung | 100 % aktive Level mit Objectives, ≥ 8 Fehlkonzepte, ≥ 9 Transfervarianten |
| 3 – Architektur-Kern | 2–3 Wochen | Diagnostik, Bibliotheks-Snapshot, Spec-Validierung, Reducer | Diagnostics-/Library-/Reducer-Tests, 25 Level grün |
| 4 – Skalierung | 3 Wochen | Machine mit Snapshot/Takt, Primitive-Registry, RAM-Modell, Worker, Performance | 256-B-RAM-Demo, Budgets, keine langen Tasks |
| 5 – Content & Evidenz | 2 Wochen | Level-JSON-Pipeline, Save v3 + Backup + Bericht, A11y-Pass, Evaluation | Level ohne Engine-Änderung; Evaluation dokumentiert |

**Aufwandseinheiten:** S ≤ 0,5 Tag, M = 1–2 Tage, L = 3–5 Tage (Einzelentwicklung, inkl. Tests).

**Arbeitsweise:** Eine Phase = ein Branch; jede Arbeitspaket-ID ein Commit/PR; Gates sind verbindlich. Feature-Flags erlauben Auslieferung ohne vollständige Phase.

**Stand (Dezember 2026):** Phase 0 (Schutznetz), Phase 1 (Lern-Integrität) sowie ESLint/Prettier/CI sind abgeschlossen. Nächste Phase: **2 – Pädagogischer Kern**. Die technischen Grenzen aus §0.6 gelten unverändert weiter.

### 4.2 Phase 0 – Schutznetz (1 Woche)

**Ziel:** Die App darf durch kaputte Daten oder fehlerhafte Aufgaben nicht mehr weiß werden; Persistenz wird ehrlich; CI verhindert Regressionen.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| A0.1 | ErrorBoundary mit „Fortschritt exportieren/zurücksetzen“ | `src/ui/ErrorBoundary.tsx` (neu), `src/main.tsx`, `src/App.tsx` | S |
| A0.2 | Save-Validator + Flush bei `pagehide`/`visibilitychange` + Fehlerbanner | `src/storage/db.ts`, `src/App.tsx` | M |
| A0.3 | Spec-/Compile-Fehler in `problems` umwandeln statt werfen | `src/engine/validate.ts`, `src/levels/check.ts`, `src/ui/Workspace.tsx` | S |
| A0.4 | CI, ESLint, Prettier, Skripte, Test-Split | `package.json`, `eslint.config.js`, `.prettierrc`, `.github/workflows/ci.yml`, `src/**/*.test.ts` | M |
| A0.5 | Fixtures: v1/v2/korrupte Saves, typische Fehlschaltungen | `src/storage/db.test.ts`, `src/engine/validate.test.ts` | M |
| A0.6 | Doku-Drift und tote Checks bereinigen | `README.md`, `src/App.tsx`, `src/engine/types.ts` | S |

**Abnahmekriterien:**

- [x] Korrupter Draft/Sandbox: App startet, Karte ist nutzbar, Hinweis + Reset angeboten.
- [x] Fehlerhafte Spec: Prüfen zeigt eine verständliche Meldung, kein Throw.
- [x] 400-ms-Debounce: Schließen/Neuladen flusht; Speicherfehler sind sichtbar.
- [x] `npm run lint`, `npm run format:check`, `npm test`, `npm run build` laufen in CI.
- [x] Alle bestehenden 25 Level bleiben grün.

**Umsetzungsstand Phase 0 (Dezember 2026):**

- [x] A0.1 ErrorBoundary mit Export/Reset/Neuladen (`src/ui/ErrorBoundary.tsx`, `src/main.tsx`).
- [x] A0.2 Save-Validierung, Notfallkopie (`localStorage`), Flush bei `pagehide`/`visibilitychange`, sichtbare Speicherfehler und Ladewarnungen (`src/storage/db.ts`, `src/App.tsx`).
- [x] A0.3 Fehlerhafte Specs und Compile-Fehler werden zu `problems` statt Exceptions (`src/engine/validate.ts`, `src/levels/check.ts`, `src/ui/Workspace.tsx`).
- [x] A0.4 CI-Workflow, ESLint + oxlint, Prettier, Skripte, Test-Split.
      TypeScript läuft als `@typescript/native` (7.0.2) für `tsc`; der Paketname `typescript` ist auf
      `@typescript/typescript6` (6.0.x) aliasiert, damit `typescript-eslint` die TS-6-API nutzen kann
      (offizieller Side-by-Side-Weg). Prettier ist auf Quellcode und Konfiguration angewendet; Markdown-Dokumente
      bleiben bewusst ausgenommen, um Tabellen und Prosa nicht umzubrechen. Der Formatcheck ist ein hartes CI-Gate.
      ESLint-Regeln: klassische React-Hooks-Regeln sind aktiv; die React-Compiler-Regeln `refs`/`immutability`
      sind für den bestehenden Latest-Ref-Pattern bewusst deaktiviert.
- [x] A0.5 Fixtures/Tests für v1/v2/korrupte Saves und fehlerhafte Spezifikationen (`src/storage/db.test.ts`, `src/engine/validate.test.ts`).
- [x] A0.6 Doku-Drift, tote Namens-Checks, Primitives nicht überschreibbar, NAND-Text präzisiert.
- [x] Test-Split: Basis 7 Testdateien/47 Tests (Engine, Level, Validierung, Ausdrücke, Storage, ErrorBoundary); nach Phase 1: 9 Dateien/56 Tests.

### 4.3 Phase 1 – Lern-Integrität (1 Woche)

**Ziel:** Die pädagogischen Versprechen werden mechanisch wahr: Rätsel, Hilfe und Lernstand lassen sich nicht mehr umgehen.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| B1.1 | `forbid`-Feld + Hierarchieprüfung; `MYSTERY` in Rätsel verbieten | `src/levels/check.ts`, `src/levels/levels.ts`, `src/levels/levels.test.ts` | S |
| B1.2 | `hideExpected` im HelpPanel respektieren, Diagnose redigieren | `src/ui/HelpPanel.tsx`, `src/ui/Workspace.tsx`, `src/levels/diagnose.ts` | S |
| B1.3 | Level-Karte verrät `produces` nicht vor dem Lösen | `src/App.tsx`, `src/styles.css` | S |
| B1.4 | Assist-/Undo-Invariante (Undo-Stack bei Neustart leeren, Lösungserkennung) | `src/ui/Workspace.tsx`, `src/App.tsx` | S |
| B1.5 | `checked` bei Undo/Redo invalidieren | `src/ui/Workspace.tsx` | S |
| B1.6 | Bus-±-Hit-Zonen; Delete nur ohne Formularfokus | `src/ui/Canvas.tsx`, `src/ui/NodeView.tsx` | S |
| B1.7 | Hilfe-Gating: Stufe 2 nach Versuch, Stufe 4 nach Bestätigung | `src/ui/HelpPanel.tsx`, `src/ui/Workspace.tsx` | M |

**Abnahmekriterien:**

- [x] Rätsel mit `MYSTERY` fällt durch (automatischer Test).
- [x] Bei `hideExpected` erscheinen in keiner Hilfe-Stufe Sollwerte.
- [x] „Lösung laden → Neu beginnen → Undo → Prüfen“ markiert weiterhin `assisted`.
- [x] Nach Undo zeigt die Tabelle keine alten Ist-Werte.
- [x] Bus-Minus dekrementiert, Bus-Plus inkrementiert.
- [x] Hilfe-Stufe 2/4 ist erst nach den definierten Bedingungen erreichbar.

**Umsetzungsstand Phase 1 (Dezember 2026):**

- [x] B1.1 `forbid`-Feld und hierarchische Prüfung; `MYSTERY` ist im Rätsel verboten (`src/levels/levels.ts`, `src/levels/check.ts`).
- [x] B1.2 `hideExpected` in der Hilfe: keine Sollwerte, keine erwartungsbasierte Diagnose, kein Prinzip-Spoiler (`src/ui/HelpPanel.tsx`).
- [x] B1.3 Level-Karte verrät `produces` bei Rätseln erst nach dem Lösen (`src/App.tsx`).
- [x] B1.4 Neustart leert Undo/Redo; geladene Musterlösungen werden bei der Prüfung erkannt. Die Markierung „mit Lösung“ bleibt nach einem Neustart bestehen und verschwindet erst bei einer nachweislich eigenständigen Lösung (`src/ui/Workspace.tsx`, `src/App.tsx`, `src/levels/solution.ts`).
- [x] B1.5 Undo/Redo invalidieren `checked` und schließen das Erfolgs-Modal (`src/ui/Workspace.tsx`).
- [x] B1.6 Bus-Schalter haben echte −/+‑Hit-Zonen; Delete/Backspace respektiert Formularfokus (`src/ui/NodeView.tsx`, `src/ui/Canvas.tsx`).
- [x] B1.7 Hilfe-Gating: tiefere Stufen erst nach einem Prüfversuch, Lösung erst nach Bestätigung (`src/ui/HelpPanel.tsx`, `src/ui/Workspace.tsx`).
- [x] Tests: 56 in 9 Dateien, inkl. Rätsel-Verbot, Hilfe-Redaktion/Gating und Musterlösungserkennung.

### 4.4 Phase 2 – Pädagogischer Kern (2 Wochen)

**Ziel:** Das Spiel misst und fördert Verständnis, nicht nur Erledigung; typische Denkfehler werden aktiv bearbeitet.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| C2.1 | `LevelObjectives`, `Prediction`, `Reflection` im Modell + Anzeige | `src/levels/types.ts`, `src/levels/levels.ts`, `src/ui/Prediction.tsx`, `src/ui/Reflection.tsx`, `src/ui/Workspace.tsx` | M |
| C2.2 | POE für die 12 Kernlevel implementieren (Frage, Auswertung, Speicherung) | `src/levels/levels.ts`, `src/ui/Prediction.tsx`, `src/storage/db.ts` | L |
| C2.3 | Fehlkonzept-Katalog + `diagnose v2` (IDs, Evidenz, Tests) | `src/levels/misconceptions.ts` (neu), `src/levels/diagnose.ts`, `src/ui/HelpPanel.tsx` | L |
| C2.4 | Transfervarianten für NOT, AND, OR, XOR, HA, FA, ADD4, MUX4, ALU4 | `src/levels/levels.ts`, `src/levels/levels.test.ts` | L |
| C2.5 | Glossar, Tooltips, Story-Chunking, Kapitel-Schaubilder | `src/levels/glossary.ts` (neu), `src/ui/Glossary.tsx` (neu), `src/ui/Workspace.tsx`, `src/styles.css`, `public/diagrams/` | M |
| C2.6 | Kommentierte Musterlösung + „Meine Schaltung vergleichen“ | `src/levels/levels.ts` (`solutionNotes`), `src/ui/HelpPanel.tsx`, `src/ui/Canvas.tsx` | L |
| C2.7 | Content-QA und Authoring-Leitfaden | `docs/level-authoring.md` (neu), `src/levels/levels.test.ts` | S |

**Abnahmekriterien:**

- [ ] 100 % der aktiven Level haben `know/do/explain`; mindestens die Hälfte hat eine Vorhersage.
- [ ] Acht Fehlkonzepte sind definiert, getestet und in der Hilfe erklärt.
- [ ] Neun Transfervarianten existieren und bestehen ihre Tests.
- [ ] Keine Story-Seite > 120 Wörter; Glossarbegriffe sind verlinkt.
- [ ] Jedes Level mit Musterlösung hat mindestens eine `solutionNote`.

### 4.5 Phase 3 – Architektur-Kern (2–3 Wochen)

**Ziel:** Die Randschwächen werden strukturell beseitigt: strukturierte Diagnostik, unveränderliche Bibliothek, validierte Specs, expliziter UI-Zustand.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| D3.1 | `Diagnostic`-Modell; Compiler/Validator/Level-Check liefern Codes + Orte; UI übersetzt | `src/engine/diagnostics.ts` (neu), `src/engine/compile.ts`, `src/engine/validate.ts`, `src/levels/check.ts`, `src/ui/*` | L |
| D3.2 | `LibrarySnapshot` + Interface-Validierung; Primitives nicht überschreibbar | `src/engine/library.ts` (neu), `src/App.tsx`, `src/levels/progress.ts`, `src/storage/db.ts` | L |
| D3.3 | Leitungen auf unbekannte Pins als `E_DANGLING_PIN` melden | `src/engine/compile.ts` | S |
| D3.4 | LUT-/Count-Caches an Bibliotheks-Revision binden | `src/engine/compile.ts` | S |
| D3.5 | Spec-IR + Ladevalidierung + Äquivalenzprüfung (≤ 20 Bit) | `src/engine/spec/*` (neu), `src/engine/validate.ts`, `src/engine/expr.ts`, Tests | L |
| D3.6 | Workspace-Reducer + explizite Session (Compiled/Simulation/Inputs) | `src/ui/workspaceReducer.ts` (neu), `src/ui/Workspace.tsx` | L |
| D3.7 | Performance-Signatur statt `structureKey`-JSON pro Drag | `src/ui/Workspace.tsx`, `src/ui/Canvas.tsx` | S |

**Abnahmekriterien:**

- [ ] `compile` liefert Diagnosen mit `nodeId`/`wireId`; UI kann Fehler hervorheben.
- [ ] Fehlerhafte Bibliotheks-Definitionen werden abgelehnt, nicht still falsch simuliert.
- [ ] Zwei gleiche Namen erzeugen eine neue Version bzw. eine klare Meldung, nie stilles Überschreiben.
- [ ] Spec-Fehler erscheinen als Problem, nie als Exception.
- [ ] Reducer-Tests decken Undo/Redo, Assist, Check, Restart ab.
- [ ] Alle 25 Level und Save-Fixtures bleiben grün.


### 4.6 Phase 4 – Skalierung (3 Wochen)

**Ziel:** Die Architektur hält den geplanten Kapiteln (Flip-Flops, Register, RAM, CPU) stand und bleibt interaktiv.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| E4.1 | `Machine` mit `snapshot`/`restore`; Simulation-Fassade bleibt | `src/engine/session.ts` (neu), `src/engine/simulate.ts`, `src/ui/Workspace.tsx` | L |
| E4.2 | Explizites Taktmodell (`step(low/high)`, mehrere `clk`-Pins, Zykluszähler) | `src/engine/simulate.ts`, `src/engine/validate.ts`, `src/ui/Workspace.tsx` | L |
| E4.3 | Primitive-Registry (`comb/clocked/memory/wiring`) | `src/engine/primitives.ts`, `src/engine/compile.ts`, `src/engine/simulate.ts` | M |
| E4.4 | Verhaltensmodelle: Register, Zähler, RAM/ROM (ohne LUT-Expansion) | `src/engine/memory.ts` (neu), `src/engine/primitives.ts`, Demo-Level intern | L |
| E4.5 | Worker-Grenze für Compile/Check/LUT | `src/engine/worker.ts` (neu), `src/ui/useEngineWorker.ts` (neu), `src/ui/Workspace.tsx` | L |
| E4.6 | Performance: Tabellen-Virtualisierung, `React.memo`, sichtbares Rendering, Budgets | `src/ui/TruthTable.tsx`, `src/ui/Canvas.tsx`, `src/ui/NodeView.tsx`, `src/ui/Workspace.tsx` | M |

**Abnahmekriterien:**

- [ ] 256-Byte-RAM-Demo läuft ohne Gatter-Expansion und bleibt bedienbar.
- [ ] Drill-down verliert den Maschinenzustand nicht mehr (Snapshot/Restore).
- [ ] Zwei `clk`-Pins werden bei einer Flanke gleichzeitig getaktet.
- [ ] Kompilieren/Prüfen blockiert den Render-Thread nicht länger als 16 ms.
- [ ] Performance-Budgets laufen in CI und schlagen bei Regression fehl.

### 4.7 Phase 5 – Content-Pipeline, Save v3, Evidenz (2 Wochen)

**Ziel:** Inhalte wachsen ohne Engine-Änderung; Spielstände sind robust und berichtsfähig; die pädagogischen Annahmen werden überprüft.

| ID | Arbeitspaket | Dateien | Aufwand |
|---|---|---|---|
| F5.1 | Level-JSON-Schema, Loader, Converter aus `buildSolution`, `validateLevels()` in CI | `src/levels/schema.ts`, `src/levels/loader.ts` (neu), `scripts/export-levels.ts` (neu), `.github/workflows/ci.yml` | L |
| F5.2 | Save v3: validierte Struktur, per-Key-Speicherung, Backup, Flush, Fehlerstatus | `src/storage/db.ts`, `src/App.tsx` | M |
| F5.3 | Fortschrittsbericht exportieren (JSON/Markdown) inkl. Lernzielen, Vorhersagen, Reflexionen | `src/storage/report.ts` (neu), `src/App.tsx` | M |
| F5.4 | A11y-Pass: Tastaturfluss, Dialoge, ARIA, Alternativansicht für Verbindungen, axe | `src/ui/*`, `src/styles.css` | L |
| F5.5 | Evaluationsprotokoll + Durchführung mit 5–10 Lernenden + Changelog | `docs/evaluation.md` (neu), `docs/changelog.md` (neu) | M |

**Abnahmekriterien:**

- [ ] Ein neues Level kann als JSON hinzugefügt werden, ohne `src/engine/**` zu ändern.
- [ ] `validateLevels()` schlägt bei fehlenden Paletten-IDs, fehlenden Spec-Ausgängen, unlösbaren Starts und doppelten IDs fehl.
- [ ] Korrupte/fehlende/alte Saves werden ohne Datenverlust (Backup) behandelt.
- [ ] Der Kernfluss ist vollständig per Tastatur bedienbar; axe ohne kritische Befunde.
- [ ] Eine Evaluationsrunde ist dokumentiert; Maßnahmen sind abgeleitet.


---

## 5. Backlog, Definition of Done, Risiken, KPIs

### 5.1 Backlog (MoSCoW)

**Must (ohne diese keine Releasefähigkeit):**

- Phase 0 komplett **(erledigt)** (ErrorBoundary, Save-Validierung/Flush, Spec-Fehler, CI/Lint).
- Phase 1 komplett **(erledigt)** (Rätsel-Verbot, `hideExpected`-Redaktion, Assist-/Undo-Invariante, `checked`-Invalidierung, Bus-±, Hilfe-Gating).
- Lernziele für alle aktiven Level.
- Fehlkonzept-Katalog v1 (8 IDs) inkl. Diagnose-Tests.
- Bibliotheks-Snapshot + Interface-Validierung + Primitives nicht überschreibbar.
- Strukturierte Diagnostik inkl. `E_DANGLING_PIN`.
- Spec-Validierung (keine Exceptions) und Äquivalenzprüfung für kleine Schaltungen.
- Save v3 mit Validierung, Backup, Flush und sichtbaren Fehlern.

**Should (deutlicher Lern- und Qualitätsgewinn):**

- POE für Kernlevel, Transfervarianten, Reflexion.
- Kommentierte Musterlösung + Vergleich.
- Glossar/Tooltips, Story-Chunking, Kapitel-Schaubilder.
- Workspace-Reducer und Session-Lifecycle.
- `Machine` mit Snapshot/Restore, explizites Taktmodell.
- Worker für Compile/Check, Tabellen-Virtualisierung.
- A11y-Pass (Tastatur, Dialoge, ARIA).
- Level-JSON-Pipeline + `validateLevels()`.

**Could (später):**

- Spaced Repetition / Wiederholungsqueue.
- Lehrer-/Klassenbericht (lokal exportiert).
- Teilen eigener Bausteine per Datei/Galerie.
- Weitere Kapitel (Flip-Flops, RAM, CPU, Assembler) auf Basis der neuen Architektur.
- Mobile Optimierung, Mehrsprachigkeit.

**Won't (vorerst):**

- Multiplayer, Konten, Cloud-Sync, Bestenlisten.
- Serverseitige Analytics oder Notenvergabe.
- Vollständiger CPU-Simulator mit Gatterlaufzeiten.
- KI-Bewertung von Reflexionstexten.

### 5.2 Globale Definition of Done

Ein Arbeitspaket ist fertig, wenn:

1. **Code:** implementiert, typisiert (`tsc --noEmit`), gelintet, ohne tote Kommentare.
2. **Tests:** neue/angepasste Tests vorhanden; bestehende 25-Level-Tests und Save-Fixtures grün.
3. **Doku:** `README.md`/`plan.md`/`docs/*` aktualisiert, wenn sich Verhalten oder Datenmodell ändern.
4. **A11y:** bei UI-Änderungen Tastaturpfad und ARIA geprüft.
5. **Performance:** keine Regression über Budget (sofern messbar).
6. **Inhalt:** bei Level-Änderungen Objectives, Glossar, QA-Checkliste und `produces`-Kette gepflegt.
7. **Nachweis:** Abnahmekriterien des Arbeitspakets erfüllt und im PR notiert (Phase + ID).

### 5.3 Quality Gates (CI)

| Gate | Kommando/Prüfung | Blockierend |
|---|---|---|
| Typprüfung | `npx tsc --noEmit` | ja |
| Lint/Format | `npm run lint`, `npm run format:check` | ja |
| Unit/SSR | `npm test` | ja |
| Property/Äquivalenz | noch nicht eingerichtet | nein (ab Phase 3) |
| Level-Katalog | `validateLevels()` in Tests | ja |
| Save-Fixtures | v1/v2/korrupt (v3 ab Phase 5) | ja |
| Build | `npm run build` | ja |
| A11y | axe/jsdom noch nicht eingerichtet | nein (ab Phase 5) |
| Performance | Benchmarks gegen Budgets | weich (Warnung), ab Phase 4 hart |
| Doku | Links/IDs/ToDos prüfen | weich |

**Regel:** Kein Merge in `main`, wenn ein hartes Gate rot ist. Weiche Gates erzeugen ein Issue.


### 5.4 Risiken und Gegenmaßnahmen

| Risiko | Wirkung | Gegenmaßnahme |
|---|---|---|
| Refactor bricht bestehende Level/Saves | Vertrauensverlust, Datenverlust | Golden-Tests, Save-Fixtures, Backup vor Migration, Feature-Flags, Strangler-Pattern |
| Content-Aufwand (Lernziele, POE, Transfer) wird unterschätzt | Planverzug | Blueprint, mit 6 Kernleveln starten, Rest iterativ; Content-QA als Checkliste |
| Versionierung wird zu komplex | Stillstand | Stufe 1: Interface-Validierung; Stufe 2: Hash/Version; keine perfekte Lösung vor Auslieferung |
| Worker/Umbau der UI überfordert | Regressionen | Nur Engine in Worker; UI bleibt zunächst synchron, Schalter hinter Flag |
| 16-Bit-Grenze kollidiert mit CPU-Plänen | Neuentwurf nötig | ADR-006 früh entscheiden; intern 32 Bit vorbereiten, pädagogisch 16 Bit behalten |
| Parallele Alt-/Neu-Pfade bleiben liegen | Wartbarkeitsverlust | Löschtermine pro Phase, Kompatibilitätsfelder nur ein Minor-Release |
| Keine echten Lernenden erreichbar | pädagogische Blindflug-Entwicklung | Frühe Kleingruppe (5–10), Beobachtungsleitfaden, Änderungen dokumentieren |
| Scope Creep durch neue Kapitel | Kernqualität leidet | Kein neues Kapitel vor Abschluss Phase 5; Qualität vor Umfang |
| Solo-Entwicklung/Bus-Faktor | Stillstand bei Ausfall | ADRs, Plan.md, Tests, klare Modulgrenzen |

### 5.5 KPIs und Messung

**Pädagogisch (automatisiert prüfbar):**

- 100 % der aktiven Level haben `know/do/explain`.
- ≥ 8 Fehlkonzepte mit Erkennungstest; 0 ungetestete Diagnose-IDs.
- ≥ 9 Transfervarianten; jede besteht ihre Tests.
- 0 Sollwert-Leaks bei `hideExpected` (Test über HelpPanel-Ausgabe).
- 0 Wege zu „ohne Lösung“ mit Musterlösung (Integritätstests).
- Anteil der Level mit Vorhersage ≥ 50 %; Teilnahme wird lokal gezählt (kein Server).

**Technisch:**

- 100 % der Save-Fixtures (v1, v2, korrupt; v3 ab Phase 5) werden ohne White Screen geladen.
- 0 geworfene Spec-/Compile-Fehler im UI-Pfad; alle erscheinen als `problems`.
- Diagnose-Abdeckung: jeder `DiagnosticCode` hat mindestens einen Test (sobald Diagnostik in Phase 3 existiert).
- Engine-Testabdeckung ≥ 80 % Statements, sobald ein Coverage-Provider eingerichtet ist; LUT-Äquivalenz ist bereits durch deterministische Tests abgesichert, Property-Tests folgen in Phase 3.
- Kompilierzeit p95 ≤ 20 ms bei ~1.000 Gattern; `runLevel` p95 ≤ 25 ms.
- Keine Main-Thread-Tasks > 50 ms im Demo-Level nach Phase 4.

**Content/Qualität:**

- `validateLevels()` in CI: 100 % Level valide (IDs, Paletten, Spec, Start lösbar).
- Story-Seiten ≤ 120 Wörter; Glossarabdeckung 100 % der Fachbegriffe.
- axe: 0 kritische Befunde; Kernfluss per Tastatur möglich.

**Prozess:**

- Jede Phase endet mit erfülltem Gate und einem kurzen Retrospektiv-Notiz.
- Offene ADRs sind entschieden oder bewusst vertagt.

**Messung:** ausschließlich lokal (Exportbericht, Tests, Benchmarks, Beobachtung). Keine Telemetrie, keine Konten, keine Serverdaten.


---

## 6. Offene Entscheidungen (ADRs)

| ADR | Frage | Empfehlung | Entscheidung bis |
|---|---|---|---|
| ADR-001 | Kurs oder Spiel? | Geführter Kurs mit Spielelementen (siehe 0.2) | entschieden |
| ADR-002 | Komponenten-Versionierung | Inhalts-Hash + `ComponentRef`; Schnittstellen unveränderlich; Primitives nicht überschreibbar | Phase 3 |
| ADR-003 | Spec-Format | IR statt Strings; Loader validiert; Strings nur als Konvertierungsformat | Phase 3 |
| ADR-004 | Takt-/Maschinenmodell | Explizites `step(low/high)` + Snapshot/Restore; kein globales „settle bis ruhig“ für neue Kapitel | Phase 4 |
| ADR-005 | Content-Format | JSON-Schema + Loader; `buildSolution` nur Dev-Konverter; CI-Validierung | Phase 5 |
| ADR-006 | Breitenmodell | Pädagogisch 16 Bit, intern 32 Bit vorbereiten; eine Quelle für `MAX_WIDTH`/`maskOf` | Phase 4 |
| ADR-007 | Worker-Grenze | Nur `compile`/`check`/LUT im Worker; UI bleibt synchron mit Cache | Phase 4 |
| ADR-008 | i18n | Zunächst Deutsch; Diagnose-Codes und UI-Texte trennen, damit Übersetzung später möglich ist | Phase 3 |
| ADR-009 | Sandbox-Freischaltung | Sandbox zeigt freigeschaltete Bausteine; „Alles erlauben“ als bewusster Laborschalter | Phase 5 |
| ADR-010 | Fortschrittsbericht | Lokaler Export (JSON/Markdown); keine Server, keine Konten | Phase 5 |
| ADR-011 | TypeScript-Toolchain | `tsc` aus `@typescript/native` (7.x); `typescript` als Alias auf `@typescript/typescript6` für ESLint | entschieden (Phase 0) |
| ADR-012 | Prettier-Geltungsbereich | Quellcode + Konfiguration; Markdown ausgenommen; Formatcheck hartes CI-Gate | entschieden (Phase 0) |

**Format:** Jede Entscheidung wird als kurze ADR-Datei in `docs/adr/NNN-titel.md` festgehalten (Kontext, Entscheidung, Konsequenzen). Der Plan verlinkt sie.

---

## 7. Nächste konkrete Schritte

**Erledigt (Phase 0/1, Dezember 2026):**

- [x] ErrorBoundary + Save-Validierung, Notfallkopie, Flush und Fehlerbanner.
- [x] Spec-/Compile-Fehler als `problems` statt Exceptions.
- [x] Rätsel-Integrität (`forbid`, Hierarchieprüfung, `MYSTERY` verboten).
- [x] `hideExpected`-Redaktion und Hilfe-Gating (keine Sollwerte/Prinzip-Spoiler; Stufe 2/4 erst nach Versuch/Bestätigung).
- [x] Assist-/Undo-Invariante, Lösungserkennung und `checked`-Invalidierung.
- [x] Bus-±-Hit-Zonen und Delete-/Fokus-Schutz.
- [x] CI, ESLint (TS-6-Alias), Prettier, Test-Split (9 Dateien / 56 Tests).

**Offen / als Nächstes:**

- [ ] **Phase 2 (Pädagogik):** Lernziel-Schema + erste 6 Level (`know/do/explain`).
- [ ] **Phase 2:** Predict–Observe–Explain und Reflexion.
- [ ] **Phase 2:** Fehlkonzept-Katalog v1 (8 IDs) + `diagnose v2`.
- [ ] **Phase 2:** Transfervarianten für die 9 Schlüsselbausteine.
- [ ] **Phase 2:** Glossar, Story-Chunking, kommentierte Musterlösung.
- [ ] **Phase 3:** `engine/diagnostics.ts`, `engine/library.ts`, Spec-IR/Property-Tests.
- [ ] **Phase 3:** Workspace-Reducer + Session-Lifecycle.
- [ ] **Phase 4:** `Machine` mit Snapshot/Restore, memory-Primitive, Worker, Performance.
- [ ] **Phase 5:** Save v3, Level-JSON-Pipeline, A11y-Pass, Evaluation.

**Wichtig:** Keine dieser Aufgaben ändert automatisch die Grenzen aus §0.6. Insbesondere bleiben 16-Bit-Busse, LUT ≤ 12 Bit, die 10-Bit-Vollprüfung und das fehlende Speicher-/CPU-Modell bestehen, bis die jeweilige Phase sie ausdrücklich adressiert.

---

## 8. Anhang: Checklisten

### 8.1 Content-Checkliste (pro Level)

- [ ] `id`, `chapter`, `title`, `goal` eindeutig und konsistent.
- [ ] `objectives.know/do/explain` formuliert (verständlich für 14-Jährige).
- [ ] Story ≤ 3 Abschnitte, ≤ 120 Wörter pro Seite, Glossarbegriffe verlinkt.
- [ ] IO/Spec/Palette konsistent; nur freigeschaltete Bausteine.
- [ ] `hideExpected`-Level: keine Sollwerte in Hilfe/Diagnose/Karten.
- [ ] Verbotstypen (`forbid`) gesetzt, falls die Aufgabe sie verlangt.
- [ ] Musterlösung besteht; typische Fehlvariante fällt durch.
- [ ] `solutionNotes` vorhanden (mindestens eine).
- [ ] `produces`-Schnittstelle dokumentiert und stabil.
- [ ] Transfervariante verlinkt (bei Schlüsselbausteinen).
- [ ] Karte verrät das Produkt nicht vor dem Lösen.

### 8.2 Barrierefreiheits-Checkliste (pro UI-Änderung)

- [ ] Alle neuen Aktionen per Tastatur erreichbar.
- [ ] Fokus sichtbar und logisch; Dialoge mit Fokus-Trap und Escape.
- [ ] Icon-Buttons haben `aria-label`; Status über `aria-live`.
- [ ] Farbe ist nicht der einzige Informationsträger (Symbol/Text/Zahl).
- [ ] Kontrast ≥ WCAG AA; Schriftgrößen skalierbar.
- [ ] Fehlermeldungen sind auch ohne Farbe verständlich.

### 8.3 Release-Checkliste

- [ ] Alle harten CI-Gates grün.
- [ ] Save-Migration v1/v2/v3 getestet; Backup vorhanden.
- [ ] 25 Level + neue Varianten bestehen.
- [ ] `validateLevels()` ohne Befund.
- [ ] Performance-Budgets eingehalten.
- [ ] README/Plan/ADRs aktuell; Doku-Drift geprüft.
- [ ] Export/Import einmal manuell durchgespielt.
- [ ] Bekannte Einschränkungen im Changelog genannt.

### 8.4 Technische Grenzen (bei Engine-/Datenänderungen)

- [ ] Breitenänderung: `MAX_WIDTH`, `maskOf`, LUT-Arrays, Split/Merge-Varianten, UI-Optionen, Import-Validierung und Tests gemeinsam angepasst.
- [ ] LUT bleibt kombinatorisch und ≤ 12 Eingangsbits; sequenzielle Bausteine werden nicht abgekürzt.
- [ ] Prüfabdeckung dokumentiert: vollständig ≤ 10 Eingangsbits, darüber Randfälle + Stichproben.
- [ ] Spec-/Compile-Fehler erscheinen als `problems`, nicht als Exception.
- [ ] Save-Migration/Backup und Import-Validierung geprüft; Größenlimit bedacht.
- [ ] Main-Thread-/Performance-Auswirkung bewertet; Worker-Entscheidung dokumentiert.
- [ ] Die Grenzen aus §0.6 sind aktualisiert, wenn sich ein Limit bewusst ändert.

---

## 9. Schlussbemerkung

Dieser Plan ändert bewusst zuerst die Regeln, dann die Inhalte, dann die Innereien. Die Reihenfolge ist kein Zufall: Solange Hilfe Sollwerte verrät, `assisted` umgehbar ist und kaputte Saves die App lahmlegen, ist jede pädagogische oder architektonische Erweiterung auf Sand gebaut. Ist das Schutznetz einmal da, wird der starke Engine-Kern zur Plattform: Lernziele, Fehlkonzepte und Transfer können wachsen, RAM/CPU/Assembler werden architektonisch vorbereitet, und jede neue Aufgabe bleibt eine Datenfrage statt einer Codeänderung.

