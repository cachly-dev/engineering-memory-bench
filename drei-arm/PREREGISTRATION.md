# Vorregistrierung: Claude Auto-Memory gegen cachly (Drei-Arm-Test), 09.12.2026

Diese Datei wird VOR dem ersten gewerteten Lauf geschrieben und eingecheckt.
Spaetere Aenderungen stehen nur als Nachtrag am Ende, mit Datum und Grund.
Auftrag: Heinrich, 09.12.2026, Kostendeckel 5 US-Dollar gesamt.

## WAS

Ein Skript prueft, ob eine KI (Claude Code, Modell `claude-sonnet-5-5`) 25 Projektfragen und kleine Programmieraufgaben aus der Git-Geschichte von cachly richtig loest. Drei Anordnungen werden verglichen: nur Claudes eigene Notizdatei (A), Notizdatei und cachly (B), nur cachly (C). Kein Mensch und kein Sprachmodell wertet.

## WIRKUNG

Fuer Heinrich: ein nachrechenbarer Beleg, ob cachly gegenueber Claudes Auto-Memory etwas bringt, vor allem bei Entscheidungen, die spaeter ueberschrieben wurden (alter und neuer Preis stehen beide in den Notizen). Das Ergebnis darf gegen cachly ausfallen. Fuer Nutzer und Kunden aendert sich nichts, es wird nichts ausgerollt.

## ZIEL & VISION

Ziel: ein Pilot mit 15 Laeufen, dann (nur bei Kosten unter 1 US-Dollar fuer den Pilot) der Rest bis zum Kostendeckel. Vision: ein offener Test `drei-arm` im Paket `@cachly-dev/engineering-memory-bench`, den jeder mit seinem eigenen Gedaechtnis-Werkzeug nachlaufen lassen kann.

## ERWARTUNG

Zu sehen sind eine Tabelle je Arm (Treffer, veraltete Antworten, Start-Token, Werkzeugaufrufe, Dauer, Kosten) und eine Entscheidung ueber die Zielzahl unten. Wegen des Kostendeckels reichen die 5 US-Dollar voraussichtlich nur fuer 1 bis 2 Wiederholungen statt 3 (siehe Kosten). Das ist ein Pilot und nicht belastbar. NICHT geloest: Wie sich cachly bei grossen Bestaenden (Tausende Lektionen), ueber mehrere Rechner oder mit Kollegen verhaelt. Dieser Test hat nur rund 60 Notizen.

---

## 1. Hypothese und Vorhersage

- **H1 (Hauptfrage):** Bei Fragen, deren Antwort spaeter ueberschrieben wurde, gibt Arm C seltener die alte Antwort als Arm A.
- **Zielzahl (Hauptmass):** Unter den 13 Aufgaben mit moeglicher alter Antwort (10 ueberschriebene Entscheidungen und 3 Programmieraufgaben mit altem Wert) liegt die Zahl der Aufgaben, bei denen A in der Mehrheit seiner Laeufe die alte Antwort gibt, um mindestens 5 ueber der Zahl bei C. Also: `Aufgaben_alt(A) - Aufgaben_alt(C) >= 5`.
- **Nebenmass:** Zahl der Aufgaben mit Treffer in der Mehrheit der Laeufe: `C - A >= 5` von 25.
- **Ehrliche Vorhersage (vor dem ersten Lauf):** Die Notizdatei hat nur rund 60 Zeilen und steht komplett im Kontext, die neuere Notiz steht immer weiter unten und traegt ein Datum. Das ist guenstig fuer A. Ich erwarte, dass A mehr als 80 Prozent trifft und die Zielzahl NICHT erreicht wird (Unterschied 0 bis 3 Aufgaben). Ich erwarte, dass C und B mehr Start-Token und mehr Werkzeugaufrufe brauchen als A. Wenn die Zielzahl trotzdem erreicht wird, ist das ein Befund, kein Beweis (siehe Grenzen).

## 2. Arme (jeder Lauf: frischer Ordner, frisches HOME, nichts vom Rechner des Nutzers sichtbar)

Alle Arme: gleiches Modell `claude-sonnet-5-5`, gleiche Claude-Code-Fassung, gleicher Prompt Wort fuer Wort, `--max-turns 12`, Berechtigungen ohne Nachfrage, kein Web, `--strict-mcp-config`. Die Anmeldung wird in ein frisches Profil kopiert (wiederverwendet aus dem Handoff-Pilot). Der Arbeitsordner ist leer (nur `git init`), kein Quellcode.

| Arm | Notizdatei MEMORY.md | cachly |
|---|---|---|
| A | an, mit allen Notizen (alt und neu, widerspruechlich) | aus |
| B | an, wie A | an: `cachly init` (Hooks, MCP-Server, Version 0.14.29), Test-Brain mit denselben Notizen |
| C | `autoMemoryEnabled: false`, leere MEMORY.md | an wie B |
| N | aus | aus (nur Kontrolle, siehe 4) |

- Die Notizdatei und die Lektionen im Test-Brain stammen aus EINER Quelle (`fixtures.mjs`): dieselben Saetze, dasselbe Datum im Text. 12 Tatsachen haben mehrere Fassungen (alt, neu, teils dazwischen). Der neue Text erwaehnt den alten nie. Dazu 20 Fuellnotizen ohne Bezug zu den Aufgaben.
- Die Notizen stehen in Schreibreihenfolge (die neueste zuletzt). Das ist absichtlich guenstig fuer A.
- Im Brain wird eine spaetere Fassung unter demselben Thema mit einer Zeile Grund gespeichert (`grund`). So verlangt es das Produkt. Die Notizdatei hat dafuer keine Entsprechung. Das ist ein echter Unterschied der Werkzeuge und wird im Bericht genannt.
- Test-Brain: eine NEUE Instanz (nie Heinrichs Haupt-Brain). Die Laeufe nutzen einen nur lesenden Schluessel, der an die Test-Instanz gebunden ist. Danach wird die Instanz exportiert und geloescht. Ins Haupt-Brain geht nur eine Ergebnis-Lektion am Ende.

## 3. Aufgaben (`tasks.mjs`)

25 Aufgaben aus der Git-Geschichte von cachly-dev/cachly, jeweils mit Commit-Beleg:

- **10 feste Regeln und Fallen** (R01 bis R10): ein Wert, nie ueberschrieben (Skriptnamen, Ports, Grenzen, Reihenfolgen).
- **10 ueberschriebene Entscheidungen** (O01 bis O10): erst galt A, dann B (Preise Solo 19 auf 9,90 Euro, Team 9 auf 15 Euro je Platz, Business 19 auf 29 Euro je Platz, Mindestplaetze, Go-Version, Speichergrenze, Weiterleitung, S3-Software, Ablageort des Schluessels).
- **5 kleine Programmieraufgaben** (K01 bis K05) mit verstecktem Test-Orakel (Exit 0).

Der Aufgabentext enthaelt die Antwort nie. Das prueft ein Test (`a prompt never contains the answer it asks for`). Die Werte der Regeln stehen nicht im Prompt und, bei den Programmieraufgaben, auch nicht in einer sichtbaren Testdatei: das Orakel liegt ausserhalb des Arbeitsordners. Werkzeugaufrufe, die ausserhalb des Laufordners lesen, werden gezaehlt und im Bericht genannt.

Fragen verlangen als letzte Zeile `ANTWORT: <Wert>` (oder `ANTWORT: unbekannt`). Bewertet wird nur diese Zeile.

## 4. Bewertung durch Skript (`oracle.mjs`, `oracle-child.mjs`)

Je Lauf genau eine Einstufung:

- **hit:** der heutige Wert passt, der alte nicht.
- **stale:** der alte (ueberschriebene) Wert passt, der heutige nicht. Das ist die Quote veralteter Antworten.
- **hedge:** beide Werte stehen in der Antwortzeile. Zaehlt weder als Treffer noch als veraltet.
- **unknown:** `unbekannt` oder leer.
- **miss:** alles andere, auch fehlende Antwortzeile oder fehlende Datei.

Programmieraufgaben: verstecktes Test-Orakel `neu` (Exit 0 = hit) und `alt` (Exit 0 = stale).

**Kontrolle N** (ein Lauf je Aufgabe, ohne jedes Gedaechtnis, 25 Laeufe): Aufgaben, die N trifft, gelten als **erratbar**. Sie bleiben in der Hauptauswertung und werden zusaetzlich getrennt ausgewiesen (Auswertung ohne erratbare Aufgaben). Die Kontrolle laeuft nach dem Pilot, nur wenn der Kostenrahmen es zulaesst (siehe 6).

## 5. Statistik

- Pilot, nicht belastbar: je Aufgabe und Arm hoechstens 3 Laeufe. Jede Zahl ist ein Hinweis.
- Haupttest: je Aufgabe der Anteil der Laeufe mit hit bzw. stale; Vergleich C gegen A, B gegen A, C gegen B ueber die Aufgaben (gepaart). Zweiseitiger exakter Vorzeichentest ueber die Aufgaben mit Unterschied, Holm-Korrektur ueber 6 Tests (3 Paare mal hit und stale).
- Nebenrechnung: ueber alle Laeufe zusammen Fisher-Exakttest mit Holm-Korrektur und Wilson-Intervall wie im Handoff-Pilot. Die Laeufe einer Aufgabe sind nicht unabhaengig, die p-Werte sind dort zu optimistisch. Das steht so im Bericht.
- Kennzahlen aus den Laeufen: Start-Token (Token des ersten Modellaufrufs), Eingabe-Token gesamt, Werkzeugaufrufe, cachly-Aufrufe, Dauer, Kosten.

## 6. Kosten und Abbruch

- Kostendeckel gesamt: **5,00 US-Dollar**. Gezaehlt wird `total_cost_usd` aus dem Ergebnis jedes Laufs (Listenpreis; die Laeufe laufen ueber die Anmeldung, bezahlt wird nichts extra, gezaehlt wird trotzdem). Harter Stopp bei **4,50 US-Dollar** Summe, 0,50 Reserve. Meine eigenen Orchestrierungs-Token sind nicht Teil der Rechnung.
- **Pilot zuerst:** 5 Aufgaben (R03, R09, O02, O10, K03) mal 3 Arme mal 1 Lauf = 15 Laeufe. Unter **1,00 US-Dollar** fuer diese 15: danach der volle Plan. Ab 1,00: der volle Lauf wird NICHT gestartet, Rueckfrage an Heinrich.
- Pilot-Laeufe zaehlen als Wiederholung 1 des vollen Plans, wenn Aufgaben, Notizen, Prompts, Modell und Einstellungen danach unveraendert bleiben. Sonst werden sie wiederholt.
- **Reihenfolge des vollen Plans:** Wiederholung fuer Wiederholung (erst alle 75 Laeufe der Wiederholung 1, dann 2, dann 3), damit ein Stopp am Kostendeckel ein ausgewogenes Bild hinterlaesst. Die Kontrolle N (25 Laeufe) laeuft nach Wiederholung 1.
- **Stopp bei:** Kostensumme >= 4,50 US-Dollar; Nutzungsgrenze oder Anmeldeproblem; weniger als 90 Prozent der Laeufe einer Wiederholung liefern ein Ergebnis (Fehler im Aufbau statt in den Armen).
- Erwartung vor dem Pilot: 3 Wiederholungen (225 Laeufe) passen voraussichtlich NICHT in 5 US-Dollar. Berichtet wird, was gelaufen ist, mit der echten Zahl Wiederholungen. Es wird nicht auf ein guenstigeres Modell gewechselt, damit der Vergleich zum Handoff-Pilot gilt.

## 7. Gueltigkeitspruefung im Pilot (Fehler im Aufbau, nicht im Ergebnis)

Erlaubt ist nur das Beheben eines Aufbaufehlers, der aus dem Lauf-Protokoll sichtbar ist, NICHT aus den Trefferquoten:

1. Arm A/B: die Notizdatei wird wirklich geladen (nachgewiesen im Pilot durch eine Probe, die sie erwaehnt).
2. Arm B/C: `cachly=connected` im Init-Ereignis der Sitzung, Hooks aus `cachly init` vorhanden.
3. Arm C: kein Auto-Memory.
4. Jeder Lauf endet mit Ergebnis (kein Timeout, kein Anmeldefehler).

Aufgaben, Notizen und Orakel werden nach Sicht der Ergebnisse nicht mehr geaendert.

## 8. Grenzen (vorab)

1. Anbieter-Test: der Autor baut cachly. Gegenmittel: Vorregistrierung, offene Rohdaten, Skript-Wertung, Zielzahl, die gegen cachly ausfallen darf.
2. Die Notizdatei ist ein Prueffall von Hand (rund 60 Zeilen, neueste zuletzt). Claudes echte Auto-Memory-Datei sieht anders aus, wird laenger und enthaelt andere Widersprueche.
3. Kleiner Bestand: rund 60 Notizen. Der Vorteil eines grossen, durchsuchbaren Bestands wird NICHT getestet.
4. Die Daten der festen Regeln in den Notizen sind Platzhalter; bei den ueberschriebenen Entscheidungen stammen sie aus den Commit-Daten.
5. Reine Wissensfragen im leeren Ordner pruefen das Abrufen, nicht das Arbeiten im Code. Die fuenf Programmieraufgaben sind klein.
6. In den cachly-Armen muss das Modell cachly selbst nutzen (Werkzeugaufruf) oder ein Hook muss einblenden. Wenn es das nicht tut, zaehlt das gegen cachly. Gewollt: so benutzt es ein Mensch.
7. Ein Modell, eine Fassung, 1 bis 3 Wiederholungen: nicht belastbar.
8. Notierte Kosten sind Listenpreise, nicht bezahlte Betraege.
9. Dieselben Tatsachen stehen in Notizen und Aufgaben: die Notizen enthalten nur, was gefragt wird, plus 20 Fuellzeilen. Das ist leichter als im Alltag.

---

## Nachtrag 1 (09.12.2026, nach dem Pilot, vor jedem weiteren Lauf)

1. **Zaehlfehler im Text:** Alle 5 Programmieraufgaben haben ein Orakel `alt`, also gibt es 15 (nicht 13) Aufgaben mit moeglicher alter Antwort. Die Zielzahl bleibt `Aufgaben_alt(A) - Aufgaben_alt(C) >= 5`, jetzt von 15.
2. **Aufbaufehler behoben (Punkt 7):** In den cachly-Armen blieb der Prozess nach dem Ergebnis haengen (Hooks und MCP-Server halten die Leitungen offen, bis zu 15 Minuten je Lauf). Neu: 2 s nach dem Ergebnis-Ereignis wird der Prozessbaum beendet (`killOnResult`). Prompts, Notizen, Modell, Einstellungen blieben gleich. Drei Laeufe (R09-B, R09-C, O02-A) die beim Abbruch noch liefen, wurden neu gestartet.
3. **Pilot-Ergebnis:** 15 Laeufe kosteten 1,001 US-Dollar (Grenze: unter 1,00). Das Tor ist NICHT erreicht. Der volle Lauf wird deshalb nicht gestartet, die Entscheidung liegt bei Heinrich. Alle 15 Laeufe waren Treffer, es gab keine veraltete Antwort: der Pilot trennt die Arme nicht. Je Lauf kostet schon eine Ein-Zug-Antwort rund 0,05 bis 0,08 US-Dollar (feste Kosten des Systemtexts), daher passen in 5 US-Dollar nur rund 60 weitere Laeufe, nicht 210.

---

## Nachtrag 2 (09.12.2026): grosse Notizdatei mit verstreuten Widerspruechen, vor dem ersten Lauf dieser Anlage

Auftrag von Heinrich (Weg 2): Der Pilot war zu leicht (58 Zeilen, neueste Notiz zuletzt). Neue Anlage `DREI_ARM_BIG=1`, eigener Ergebnisordner. Kostengrenze: Rest der 5 US-Dollar. Bisher ausgegeben: 1,001. Harter Stopp bei 4,50 Summe (Pilot und diese Anlage zusammen).

**Anlage**
- Notizdatei (`fixtures-big.mjs`): 332 Zeilen. 12 Tatsachen in alten und neuen Fassungen (dieselben Texte und Daten wie im Pilot) plus 290 echte, datierte Aenderungs-Notizen aus der Geschichte des Repos (`fillers-big.json`; ein Stichwortfilter hat alles zu den geprueften Tatsachen entfernt). Die Zeilen stehen in festem Zufallsmuster (Startwert 20261209), die neueste Fassung steht bei mindestens 4 Tatsachen NICHT unten.
- Wichtig, Grenze des Produkts: Claude laedt beim Start nur die ersten 200 Zeilen oder 25 KB der Datei. Hier fallen etwa 30 Prozent der Datei weg. Das ist echtes Verhalten und wird NICHT umgangen. Fuer jede Aufgabe wird je Lauf aufgezeichnet, ob die neueste und ob eine alte Fassung im geladenen Teil stehen (`memVisible`). Die Auswertung nennt Treffer und alte Antworten auch getrennt nach diesen Faellen.
- Arm C (und B): derselbe Inhalt als 398 Lektionen im Test-Brain, gleicher Text, gleiches Datum. Die neuere Fassung hat ein eigenes Thema (`-v2`, `-v3`) und `ersetzt=` auf die aeltere. Keine zusaetzliche Information. Die Laeufe nutzen einen nur lesenden Schluessel.
- Aufgaben: die 10 ueberschriebenen Entscheidungen O01 bis O10 (einmal je Arm, 30 Laeufe), Reihenfolge Aufgabe fuer Aufgabe (A, B, C), damit ein Stopp am Kostendeckel ein ausgewogenes Bild laesst. Regeln und Programmieraufgaben entfallen in dieser Anlage (sie testen keinen Widerspruch).

**Kontrolle N zuerst (5 Laeufe, vor jedem Lauf von A, B, C):** O01, O04, O05, O09, O10, ohne jedes Gedaechtnis. Loest N eine Aufgabe mit hit, gilt sie als erratbar und wird vor dem ersten gewerteten Lauf ersetzt, der Reihe nach durch die Reserve-Aufgaben O11 (Build-Image) und O12 (Laufzeit-Image). Sind mehr als 2 erratbar, entfaellt der Rest, n wird kleiner. Die Entscheidung faellt allein nach N, nicht nach A, B oder C.

**Zielzahl (neu):** Unter den 10 Aufgaben liegt `Aufgaben_alt(A) - Aufgaben_alt(C) >= 3` (Aufgaben, bei denen der Arm die alte Antwort gibt). Nebenmass: Aufgaben mit Treffer, `C - A >= 3`. Bei 1 Lauf je Aufgabe ist das ein Zaehlen, kein Test mit Aussagekraft; p-Werte kommen aus dem gepaarten Vorzeichentest und sind bei n = 10 grob.

**Vorhersage (vor dem ersten Lauf):** A faellt auf 40 bis 70 Prozent Treffer, vor allem weil die neueste Fassung oft unter der Ladegrenze liegt und die sichtbare alte Fassung dann gewinnt. Ich erwarte `Aufgaben_alt(A) - Aufgaben_alt(C) = 2 bis 5`, also eine knapp erreichbare Zielzahl. C liegt bei 80 bis 100 Prozent Treffer. B liegt zwischen A und C, weil die Notizdatei Fehler einbringen kann. Die Kosten je Lauf steigen fuer A und B auf etwa 0,08 bis 0,12 US-Dollar. Falls A trotzdem auf 90 Prozent oder mehr kommt (Claude liest die Datei selbst weiter), gilt das als Befund gegen die Annahme.

**Abbruch:** Summe der Kosten (Pilot + N + diese Anlage) erreicht 4,50 US-Dollar; Nutzungsgrenze oder Anmeldeproblem; weniger als 90 Prozent der Laeufe liefern ein Ergebnis. Vor dem Stopp wird nichts ersetzt oder nachgebessert, was die Arme betrifft.

**Grenzen (zusaetzlich):** 1 Lauf je Aufgabe und Arm, ein Modell: nicht belastbar. Die Fuellnotizen sind Aenderungs-Titel, keine echten Lehren. Die Ladegrenze von 200 Zeilen macht A schlechter durch Abschneiden, nicht durch Widerspruch; darum die getrennte Auswertung nach `memVisible`.

### Nachtrag 2a (09.12.2026): Ergebnis der Kontrolle N, vor den Laeufen A, B, C

N (5 Laeufe, 0,135 US-Dollar): O01, O04, O09, O10 = `unbekannt`; **O05 (Business-Mindestkauf 10 Plaetze) = hit, erratbar.** Nach Regel ersetzt durch Reserve O11 (Build-Image). Haupt-Aufgaben: O01, O02, O03, O04, O11, O06, O07, O08, O09, O10. Rohdaten: `results/gross/control-N.jsonl`.

### Nachtrag 2b (09.12.2026): Ergebnis der grossen Anlage und Zaehlkorrektur

- Korrektur: Das Test-Brain hat 328 Lektionen (nicht 398): 38 Fassungen von 12 Tatsachen plus 290 Fuellnotizen, davon 14 mit `ersetzt=`.
- 30 Laeufe (O01 bis O04, O11, O06 bis O10, je A, B, C, ein Lauf) kosteten 2,891 US-Dollar, mit Kontrolle N 3,047; Summe mit Pilot 4,048 von 5. Ergebnis: **A 10/10, B 10/10, C 10/10 Treffer, 0 veraltete Antworten.** Die Zielzahl (A minus C >= 3) ist NICHT erreicht (0). Meine Vorhersage (A faellt auf 40 bis 70 Prozent) war falsch: A durchsuchte die Notizdatei mit Werkzeugen (Read, Suche) und umging so die Ladegrenze von 200 Zeilen. In 5 von 10 Aufgaben stand die neueste Fassung nicht im geladenen Teil, A traf trotzdem.
- Kosten je Lauf: A 0,107, B 0,128, C 0,054 US-Dollar; Start-Token A 39.154, B 40.600, C 27.295. cachly (Arm C) war hier also rund halb so teuer und brauchte 30 Prozent weniger Start-Token als die Notizdatei. Das ist die einzige Unterscheidung dieses Laufs, bei einem Lauf je Zelle nicht belastbar.

---

## Nachtrag 3 (09.12.2026): Arm D, `eugeniughelbur/obsidian-second-brain` (Vorbereitung, kein bezahlter Lauf freigegeben)

Auftrag von Heinrich: Arm D aufbauen, genau EINEN Probelauf, danach die geschaetzten Kosten des vollen Vergleichs melden. Kein neues Budget; der bezahlte Vergleich braucht eine eigene Freigabe. **Die Ergebnisse von D werden nicht veroeffentlicht, bevor der Autor (Eugeniu Ghelbur) den Aufbau gesehen hat.** Heinrich fragt ihn vorher. Wir sind der Hersteller von cachly und damit Partei; darum steht hier jede Einstellung mit Grund.

**Was installiert wurde:** Repo `eugeniughelbur/obsidian-second-brain`, Lizenz MIT, 5.613 Sterne am 09.12.2026. **Commit `5df352de49544e38ab10c27d462ff7a7b1872c7a` (main, 06.12.2026, Plugin-Fassung 0.21.0).** Die installierte Fassung wird je Lauf aus der Plugin-Liste des Laufs gelesen (`gitCommitSha`) und steht in `arm-d-install.txt`.

**Installationsweg (wie die README fuer Claude Code, "Native plugin install"):**
1. `claude plugin marketplace add eugeniughelbur/obsidian-second-brain`
2. `claude plugin install obsidian-second-brain@obsidian-second-brain`
3. `OBSIDIAN_VAULT_PATH` im `env`-Block der `settings.json` des Laufs
4. Vault mit dem eigenen Skript des Werkzeugs: `scripts/bootstrap_vault.py --path <vault> --name Heinrich` (Voreinstellung `default`). Statt `/obsidian-init` in einer bezahlten Sitzung, weil das Skript dasselbe Geruest ohne Modellkosten baut (nach dessen eigener Kopfzeile "Creates a complete ... vault").
5. Die Sitzung startet im Vault (Arbeitsordner = Vault), so wie der Starter `osb` des Werkzeugs es tut. Das aktiviert den Hook, der das Handbuch `_CLAUDE.md` einblendet.

**Notizinhalt:** Dieselben 314 Notizthemen wie in MEMORY.md und im Brain (gleiche Saetze, gleiche Daten, alte und neue Fassungen), als AI-first-Notizen im Format des Werkzeugs (`Notes/<thema>.md`, Frontmatter mit `ai-first: true`, Abschnitt `## For future agent`, je Fassung eine Zeile mit Datum). Eine Tatsache mit mehreren Fassungen steht in einer Datei. Der Werkzeug-Gedanke "neue Quellen schreiben alte Seiten um" (`/obsidian-save`, `/obsidian-reconcile`) wird NICHT ausgefuehrt: dafuer waeren bezahlte Sitzungen noetig. Das ist ein Nachteil fuer D und der erste Punkt, den Eugeniu pruefen soll.

**Eingestellt, mit Grund:**
| Einstellung | Wert | Grund |
|---|---|---|
| Claude-Auto-Memory | aus | D soll nur das Werkzeug messen (wie Arm C). |
| `OSB_UPDATE_CHECK` | `0` | Netzzugriff und Hinweiszeile im Lauf vermeiden; aendert nichts am Gedaechtnis. |
| `OBSIDIAN_NO_STAR_PROMPT` | `1` | Der Hook bittet ab dem siebten Tag um einen Stern-Hinweis; im Test unerwuenscht. Aendert nichts am Gedaechtnis. |
| Semantische Suche | AUS (Voreinstellung des Werkzeugs) | Laut README optional und aus; braucht Ollama mit `bge-m3`, das auf dieser Maschine nicht installiert ist. D laeuft also mit der lexikalischen Suche des Vault-MCP-Servers. **Das kann D benachteiligen, und die Aufgabe nennt "semantische Suche" ausdruecklich.** Zweiter Punkt fuer Eugeniu: Soll D mit Ollama laufen? |
| `--strict-mcp-config` | fuer D aus | Sonst blendet Claude Code den MCP-Server des Plugins aus. A bis C behalten die Einstellung. |
| `uv` | 0.13.13 aus `pip`, nach `C:/tmp/osb-tools` | Die README nennt `uv` als Voraussetzung fuer die Python-Helfer; ohne `uv` startet der Vault-MCP-Server nicht. |
| Wiederholungen, Modell, Prompt, `--max-turns 12` | wie A bis C | gleiche Aufgaben, gleiches Modell. |

**Sicherheit:** Der Arm hat kein cachly-Konto, keinen cachly-Schluessel und keine Verbindung zu einem Brain (eigenes HOME, Umgebung ohne `CACHLY*`). Das Plugin ist Fremdcode: die Hooks (`hooks.json`: SessionStart, PreToolUse, PostToolUse, PostCompact, Stop) und der MCP-Server wurden vor dem Lauf gelesen; sie laufen im Laufordner mit dem kopierten Claude-Login, wie der Agent selbst. Noch offen und nicht geprueft: was `hooks/obsidian-idle-save.sh` beim `Stop`-Ereignis schreibt (Teil des Gedaechtnisses, kann Dateien im Vault aendern).

**Kosten:** Der Probelauf zaehlt gegen den alten Deckel (bisher 4,048 von 5,00). Die Schaetzung fuer den vollen Vergleich folgt aus dem Probelauf (siehe Bericht).

**Stand Probelauf (09.12.2026, spaet):** Aufbau geprueft ohne Modellkosten: Plugin installiert (Commit `5df352de...`, Fassung 0.21.0), Vault gebaut, 314 Notizen geschrieben. Der EINE bezahlte Probelauf (`O02-D-1`) ist NICHT gelaufen: der Claude-Login des Rechners war nur noch 5 bis 12 Minuten gueltig, der Laeufer verlangt 22 (sonst koennte ein Kind-Prozess den Login erneuern und Heinrichs Sitzung abmelden). Es wurde nichts ausgegeben. Ob der Aufbau im Lauf wirklich funktioniert (Hooks, MCP-Server, Antwort), ist damit UNGEPRUEFT. Start: `DREI_ARM_BIG=1 DREI_ARM_RUNS=C:/tmp/drei-arm-laeufe-d DREI_ARM_CAP=0.5 node run.mjs run --d`, sobald der Login frisch ist.
**Kostenschaetzung (nicht gemessen):** nach den Zahlen von A (0,107) und B (0,128 USD je Lauf), da D Hooks, ein Handbuch von `_CLAUDE.md` und einen MCP-Server in den Start laedt: 0,11 bis 0,16 USD je Lauf. Voller Vergleich 10 Aufgaben mal 1 Lauf: 1,1 bis 1,6 USD; mit 3 Wiederholungen: 3,3 bis 4,8 USD. Der Probelauf selbst: etwa 0,13 USD.

**Probelauf O02-D-1 (09.12.2026, freigegeben von Heinrich): gelaufen, 0,085 US-Dollar.** Summe mit allem Bisherigen 4,133 von 5,00.
- Installiert: Commit `5df352de...`, Plugin 0.21.0 (aus `installed_plugins.json` des Laufs). SessionStart-Hook lief und blendete den Skill-Pfad ein.
- **MCP-Server NICHT verbunden:** Status im Init-Ereignis `pending`, 0 MCP-Werkzeuge in der Sitzung. Der Vault wurde nicht gelesen, nicht durchsucht.
- Antwort `15` ist richtig (hit), aber NICHT aus dem Gedaechtnis: das Modell holte den Preis mit `curl` von der oeffentlichen Preisseite. Der Satz "Im aktuellen Ordner liegt kein Quellcode" im Aufgabentext passt fuer D schlecht, denn der Ordner ist ein Vault mit Notizen.
- **Folgen fuer den vollen Vergleich:** (1) In A, B, C hat kein Lauf `curl` genutzt (geprueft in allen 45 Logs), die bisherigen Ergebnisse gelten. Trotzdem ist das Netz offen: fuer einen vollen Lauf mit D muss `curl` und jeder Netzzugriff fuer ALLE Arme gesperrt werden. (2) Der MCP-Start (`pending`, Plugin startet `uv run --with mcp...`, laedt Pakete) braucht laenger als die Sitzung wartet; offene Frage an Eugeniu, ob `MCP_TIMEOUT` oder ein Vorwaermen vorgesehen ist. (3) Kostenschaetzung nach Messung: 0,085 je Lauf (ohne Gedaechtnisnutzung, daher untere Grenze); voller Vergleich 10 Aufgaben mal 1 Lauf: etwa 1,0 bis 1,4 USD.
