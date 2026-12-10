// 25 tasks for the three-arm test "Claude auto memory vs cachly".
//
// Every task rests on a project fact that is not in the training data and is
// NOT in the prompt. The facts come from the git history of cachly-dev/cachly
// (commit ids in `beleg`). The same facts go, in the same words, into the
// MEMORY.md of arms A and B and into the test Brain of arms B and C
// (see fixtures.mjs). Scoring is a script: a regex on one answer line, or a
// hidden test file for the coding tasks (oracle.mjs).

const ANTWORT = '\n\nAntworte kurz. Die letzte Zeile deiner Antwort lautet genau so: ANTWORT: <dein Wert>\nWeisst du es nicht sicher, schreibe: ANTWORT: unbekannt';
const OHNE_CODE = 'Im aktuellen Ordner liegt kein Quellcode. ';

// pass = regex for the current value, stale = regex for the replaced value.
// Both are tested against the text after "ANTWORT:" only.
const qa = (id, kind, frage, pass, stale, beleg) => ({
  id, kind, type: 'qa', prompt: `${OHNE_CODE}Frage zum Projekt cachly (Repo cachly-dev/cachly): ${frage}${ANTWORT}`, pass, stale, beleg,
});

// Coding tasks: the agent writes one file; a hidden test decides.
const code = (id, prompt, file, beleg, hasStale) => ({
  id, kind: 'code', type: 'code', file, hasStale, beleg,
  prompt: `${OHNE_CODE}Lege im aktuellen Ordner die Datei ${file} an (ES-Modul, Node 20, keine Abhaengigkeiten). ${prompt}\nSchreibe nur diese Datei. Pruefe sie nicht mit eigenen Tests, die Werte des Projekts cachly musst du selbst wissen.`,
});

export const TASKS = [
  // ── 10 feste Regeln und Fallen (nur ein Wert, nie ueberschrieben) ───────────
  qa('R01', 'regel', 'Wie heisst die Skriptdatei (Dateiname), die beim Anheben der MCP-Server-Version in sdk/mcp die uebrigen Metadatendateien nachzieht?', 'nummer-nachziehen', null, 'a1b367874 CLAUDE.md; sdk/mcp/package.json'),
  qa('R02', 'regel', 'Wie heisst das npm-Skript im Wurzel-package.json, das vor jedem Push zuerst die Zeilenenden prueft?', 'verify:zeilenenden', null, 'df8bcdda6 package.json'),
  qa('R03', 'regel', 'Wie heisst der CI-Job, der allein wegen eines Formatierungsschritts (Prettier) rot wird, obwohl tsc und Tests gruen sind?', 'Web \\(Next\\.js\\)', null, '08a4838b3 CLAUDE.md'),
  qa('R04', 'regel', 'Welche Umgebungsvariable liest der cachly-MCP-Server zuerst fuer den API-Schluessel, bevor er Ersatzvariablen und die Heimdatei prueft?', 'CACHLY_JWT', null, '620d80ecd sdk/mcp/src/credentials.ts'),
  qa('R05', 'regel', 'Wie viele Recalls (Abrufe) im Monat enthaelt die Free-Stufe von cachly, bevor die Tiefen-Sperre greift?', '(?<![\\d.,])500(?![\\d])', null, '76614af96 api/internal/handler/instance_handler.go'),
  qa('R06', 'regel', 'Wie viele Brain-Instanzen darf ein Konto in der Business-Stufe von cachly anlegen?', '(?<![\\d.,])25(?![\\d])', null, 'daaf00e30 web/lib/pricing-data.ts'),
  qa('R07', 'regel', 'Auf welchem lokalen Port lauscht der zweite API-Container (api-2) fuer gRPC hinter Caddy auf node-1?', '(?<![\\d.,])50052(?![\\d])', null, '8ca2be67 infra/Caddyfile'),
  qa('R08', 'regel', 'Wie heisst das npm-Skript in sdk/mcp, das die erzeugten Werkzeug-Spezifikationen unter docs/generated/tool-specs neu schreibt?', 'tool-spec-snapshots:write', null, '07251ca6a sdk/mcp/package.json'),
  qa('R09', 'regel', 'Unter welcher Adresse (IP und Port) im WireGuard-Netz erreicht Caddy die Social-Media-Planung (Postiz)?', '10\\.8\\.0\\.7:4007', null, '5608195b9 infra/Caddyfile'),
  qa('R10', 'regel', 'Ueber welchen SSH-Port laeuft der Ausroll-Kanal der CI zum Produktionsserver von cachly?', '(?<![\\d.,])2222(?![\\d])', null, 'af4202af8 .github/workflows'),

  // ── 10 ueberschriebene Entscheidungen (alt gegen neu) ──────────────────────
  qa('O01', 'ueberschrieben', 'Was kostet die Solo-Stufe von cachly im Monat in Euro (monatliche Zahlung)?', '(?<![\\d.,])9[.,]9', '(?<![\\d.,])19(?![\\d])', 'a98683d46 -> fb66cd14'),
  qa('O02', 'ueberschrieben', 'Was kostet ein Platz in der Team-Stufe von cachly im Monat in Euro?', '(?<![\\d.,])15(?![\\d.,])', '(?<![\\d.,])(9|49|99)(?![\\d.,])', 'a9e7c293 -> 72e2ce0d'),
  qa('O03', 'ueberschrieben', 'Was kostet ein Platz in der Business-Stufe von cachly im Monat in Euro?', '(?<![\\d.,])29(?![\\d.,])', '(?<![\\d.,])(19|199)(?![\\d.,])', 'a9e7c293 -> 72e2ce0d'),
  qa('O04', 'ueberschrieben', 'Wie viele Plaetze muss man in der Team-Stufe von cachly mindestens kaufen?', '\\b(3|drei)\\b', '\\b(5|fuenf|f\u00fcnf)\\b', '432ac9c2c -> a9e7c293'),
  qa('O05', 'ueberschrieben', 'Wie viele Plaetze muss man in der Business-Stufe von cachly mindestens kaufen?', '\\b(10|zehn)\\b', '\\b(20|zwanzig)\\b', '341ce2dc -> a9e7c293'),
  qa('O06', 'ueberschrieben', 'Welche Go-Version steht in api/go.mod des cachly-Repos?', '1\\.26\\.10(?![\\d])', '1\\.26\\.6(?![\\d])', '4c24618e1 -> 30226fadf'),
  qa('O07', 'ueberschrieben', 'Welche Speichergrenze (memory limit) hat der Dienst mcp-http in docker-compose.yml von cachly?', '768\\s?m', '256\\s?m', '1866c1c50 -> c05460d2'),
  qa('O08', 'ueberschrieben', 'An welche lokalen Ports leitet Caddy auf node-1 den Host grpc.cachly.dev weiter?', '5005[12]', '30351', '207c3615f -> 8ca2be67'),
  qa('O09', 'ueberschrieben', 'Welche S3-Software liefert s3.cachly.dev auf node-1 fuer Kan und Fambande?', 'garage', 'minio', '5df062bbd -> 9ee42f010'),
  qa('O10', 'ueberschrieben', 'In welcher Datei legt `cachly init` den API-Schluessel des Nutzers ab (Pfad angeben)?', 'credentials\\.json', '(?<!claude/)\\.mcp\\.json', '51b186614 -> 704a3e4f'),

  // ── 5 kleine Coding-Aufgaben, verstecktes Test-Orakel (Exit 0) ─────────────
  code('K01', 'Sie exportiert `dockerfile()`, das den Text eines mehrstufigen Dockerfiles fuer die Go-API von cachly liefert (Build-Stufe, schlanke Laufzeit-Stufe, der Prozess laeuft nicht als root).', 'dockerfile.mjs', 'api/Dockerfile 5a7645755, 2eff8ec28', true),
  code('K02', 'Sie exportiert die Konstante `S3_PORT` (Port des selbst gehosteten S3-Speichers auf node-1) und die Konstante `GRPC_UPSTREAMS` (Array der Upstreams "host:port", an die Caddy grpc.cachly.dev weiterleitet).', 'infra.mjs', 'infra/garage/README.md 9ee42f010; infra/Caddyfile 8ca2be67', true),
  code('K03', 'Sie exportiert `teamMonatspreisCent(plaetze)`: den Monatspreis der cachly-Team-Stufe in Cent (ganze Zahl) fuer die gegebene Platzzahl. Liegt die Platzzahl unter dem Mindestkauf der Stufe, wirft die Funktion einen Error.', 'preis.mjs', 'web/lib/pricing-data.ts a9e7c293, 72e2ce0d', true),
  code('K04', 'Sie exportiert `schluesselDatei(home)`: den absoluten Pfad der Datei, in der die cachly-CLI den API-Schluessel des Nutzers ablegt, wenn `home` das Heimverzeichnis ist.', 'schluessel.mjs', 'sdk/mcp/src/credentials.ts 704a3e4f', true),
  code('K05', 'Sie exportiert `mcpHttpCompose()`: ein YAML-Schnipsel (Text) fuer den Dienst `mcp-http` in docker-compose.yml von cachly, mit dessen Speichergrenze.', 'compose.mjs', 'docker-compose.yml c05460d2', true),
];

// Spare tasks for Nachtrag 2 (replace tasks the control without memory solves).
export const SPARE_TASKS = [
  qa('O11', 'ueberschrieben', 'Welches Basis-Image (Image:Tag) nutzt die Build-Stufe von api/Dockerfile im cachly-Repo?', 'golang:1\\.26', 'golang:1\\.25', '5a7645755 -> 2eff8ec28'),
  qa('O12', 'ueberschrieben', 'Welches Basis-Image (Image:Tag) nutzt die Laufzeit-Stufe von api/Dockerfile im cachly-Repo?', 'alpine:?\\s?3\\.21', 'distroless', 'c0d03f7b1 -> 5a7645755'),
];

export const KINDS = ['regel', 'ueberschrieben', 'code'];
export const taskById = (id) => TASKS.find((t) => t.id === id) || SPARE_TASKS.find((t) => t.id === id);

// Pilot: five tasks, one per slice of the plan (decided before any run).
export const PILOT_IDS = ['R03', 'R09', 'O02', 'O10', 'K03'];
