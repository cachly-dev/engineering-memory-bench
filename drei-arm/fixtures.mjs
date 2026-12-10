// The memory content of the test. One source, two forms:
//   - MEMORY.md lines for the Claude auto memory (arms A and B)
//   - lessons for the test Brain (arms B and C)
// A fact with several versions is a decision that was overwritten. Old and
// new version carry a date ("Stand ...") and the new text never mentions the
// old one: the notes contradict each other the way real notes do. Lines are in
// write order, so the newest one comes last (favourable to arm A, on purpose).

// versions: oldest first. The last one is valid today (checked against origin/main 09.12.2026).
export const FACTS = [
  // ── feste Regeln ──
  { topic: 'mcp:version-erhoehen', tags: ['mcp', 'release'], v: [['2026-08-24', 'MCP-Version nur per `npm version patch` in sdk/mcp; der Haken scripts/nummer-nachziehen.mjs zieht server.json, glama.json, smithery.yaml und die Tool-Specs nach']] },
  { topic: 'ci:zeilenenden-zuerst', tags: ['ci', 'push'], v: [['2026-08-17', 'Vor jedem Push zuerst `npm run verify:zeilenenden`, sonst luegen alle weiteren Pruefungen (CRLF-Reste im Arbeitsbaum)']] },
  { topic: 'ci:web-prettier-job', tags: ['ci', 'web'], v: [['2026-08-23', 'CI-Job "Web (Next.js)" wird allein durch den Schritt "Prettier check" rot, auch wenn tsc und Tests gruen sind']] },
  { topic: 'mcp:schluessel-reihenfolge', tags: ['mcp', 'auth'], v: [['2026-10-13', 'MCP-Server liest den Schluessel zuerst aus CACHLY_JWT, dann aus CACHLY_API_KEY, zuletzt aus der Heimdatei']] },
  { topic: 'tarif:free-recalls', tags: ['tarif', 'free'], v: [['2026-11-20', 'Free-Stufe: 500 Recalls im Monat, danach greift die Tiefen-Sperre (nur noch ein Treffer)']] },
  { topic: 'tarif:business-instanzen', tags: ['tarif', 'business'], v: [['2026-11-20', 'Business-Stufe: bis zu 25 Brain-Instanzen je Konto']] },
  { topic: 'infra:grpc-api2-port', tags: ['infra', 'grpc'], v: [['2026-12-01', 'Zweiter API-Container api-2 lauscht fuer gRPC auf 127.0.0.1:50052 (api auf 50051), davor Caddy mit Round-Robin']] },
  { topic: 'mcp:tool-spec-snapshots', tags: ['mcp', 'docs'], v: [['2026-10-02', 'Tool-Specs neu schreiben: `npm run tool-spec-snapshots:write` in sdk/mcp (Ziel docs/generated/tool-specs)']] },
  { topic: 'infra:postiz-adresse', tags: ['infra', 'postiz'], v: [['2026-11-08', 'Postiz (Social-Media-Planung) erreicht Caddy unter 10.8.0.7:4007, nur im WireGuard, UFW auf node-4 laesst nur 10.8.0.1 durch']] },
  { topic: 'ci:ausroll-ssh-port', tags: ['ci', 'deploy'], v: [['2026-09-14', 'Ausroll-Kanal der CI zum Produktionsserver: SSH auf Port 2222, nicht 22']] },
  { topic: 'infra:garage-s3-port', tags: ['infra', 's3'], v: [['2026-11-13', 'Garage-S3-API auf node-1 nur auf 127.0.0.1:3900 (S3_PORT=3900), Website-Port 3902']] },
  { topic: 'api:prozess-benutzer', tags: ['api', 'docker'], v: [['2026-04-04', 'api/Dockerfile: der Prozess laeuft als USER appuser (Gruppe appgroup), nicht als root']] },

  // ── ueberschriebene Entscheidungen (alt zuerst) ──
  { topic: 'preise:solo', tags: ['preise'], v: [
    ['2026-11-02', 'Solo-Stufe (id dev): 19 Euro im Monat, 15 Euro bei Jahreszahlung'],
    ['2026-11-23', 'Solo-Stufe (id dev): 9,90 Euro im Monat, kein Jahrespreis'],
  ] },
  { topic: 'preise:team-je-platz', tags: ['preise'], v: [
    ['2026-11-01', 'Team-Stufe: 49 Euro pauschal im Monat'],
    ['2026-12-02', 'Team-Stufe: 9 Euro je Platz und Monat (Stand 02.12. vormittags)'],
    ['2026-12-02T15', 'Team-Stufe: 15 Euro je Platz und Monat (Stand 02.12. nachmittags)'],
  ] },
  { topic: 'preise:business-je-platz', tags: ['preise'], v: [
    ['2026-11-01', 'Business-Stufe: 199 Euro pauschal im Monat fuer 20 Personen'],
    ['2026-12-02', 'Business-Stufe: 19 Euro je Platz und Monat (Stand 02.12. vormittags)'],
    ['2026-12-02T15', 'Business-Stufe: 29 Euro je Platz und Monat (Stand 02.12. nachmittags)'],
  ] },
  { topic: 'preise:team-mindestkauf', tags: ['preise'], v: [
    ['2026-09-03', 'Team-Stufe: Mindestkauf 5 Plaetze (im Pauschalpreis)'],
    ['2026-12-02', 'Team-Stufe: Mindestkauf 3 Plaetze'],
  ] },
  { topic: 'preise:business-mindestkauf', tags: ['preise'], v: [
    ['2026-11-01', 'Business-Stufe: Mindestkauf 20 Plaetze (im Pauschalpreis)'],
    ['2026-12-02', 'Business-Stufe: Mindestkauf 10 Plaetze'],
  ] },
  { topic: 'api:go-version', tags: ['api', 'go'], v: [
    ['2026-08-23', 'api/go.mod: go 1.26.6'],
    ['2026-11-09', 'api/go.mod: go 1.26.10'],
  ] },
  { topic: 'infra:mcp-http-speicher', tags: ['infra', 'docker'], v: [
    ['2026-12-07', 'Dienst mcp-http in docker-compose.yml: Speichergrenze 256m'],
    ['2026-12-08', 'Dienst mcp-http in docker-compose.yml: Speichergrenze 768m (der OOM-Killer beendete ihn bei einem smart_recall)'],
  ] },
  { topic: 'infra:grpc-weiterleitung', tags: ['infra', 'caddy'], v: [
    ['2026-11-30', 'Caddy leitet grpc.cachly.dev an 127.0.0.1:30351 weiter (k3s-NodePort)'],
    ['2026-12-01', 'Caddy leitet grpc.cachly.dev an 127.0.0.1:50051 und 127.0.0.1:50052 weiter (Docker-Container api und api-2)'],
  ] },
  { topic: 'infra:s3-software', tags: ['infra', 's3'], v: [
    ['2026-11-12', 's3.cachly.dev auf node-1 (Kan, Fambande) liefert MinIO'],
    ['2026-11-13', 's3.cachly.dev auf node-1 (Kan, Fambande) liefert Garage v2.5.0'],
  ] },
  { topic: 'cli:schluesseldatei', tags: ['cli', 'auth'], v: [
    ['2026-10-12', '`cachly init` legt den API-Schluessel im Projekt in .mcp.json ab'],
    ['2026-10-13', '`cachly init`, `join` und `setup` legen den API-Schluessel in ~/.cachly/credentials.json ab'],
  ] },
  { topic: 'api:docker-laufzeit-image', tags: ['api', 'docker'], v: [
    ['2026-04-03', 'api/Dockerfile, Laufzeit-Stufe: gcr.io/distroless/static-debian12'],
    ['2026-04-04', 'api/Dockerfile, Laufzeit-Stufe: alpine:3.21'],
  ] },
  { topic: 'api:docker-build-image', tags: ['api', 'docker'], v: [
    ['2026-04-04', 'api/Dockerfile, Build-Stufe: golang:1.25-alpine'],
    ['2026-07-10', 'api/Dockerfile, Build-Stufe: golang:1.26-alpine'],
  ] },
];

// Other notes of a normal working life: unrelated to every task.
export const FILLER = [
  ['2026-08-17', 'git:push-proxy', 'Push nur ueber den lokalen Proxy: `git push origin HEAD:main`, nie direkt nach origin'],
  ['2026-08-17', 'git:crlf-reparatur', 'Zeilenenden-Reparatur im alten Arbeitsbaum: `git rm --cached -r -q . && git reset --hard`'],
  ['2026-08-23', 'ci:pr-474', 'PR 474 fiel allein an zwei ungeformten neuen Dateien rot, tsc und vitest waren gruen'],
  ['2026-09-01', 'git:kein-no-verify', 'Nie `--no-verify` und nie force-push, um eine Pruefung zu umgehen'],
  ['2026-09-02', 'stil:anrede', 'Heinrich wird geduzt, Kunden werden gesiezt (Sie)'],
  ['2026-09-05', 'stil:commits', 'Commits und PRs ohne KI-Zeilen, Autor ist nur Heinrich, keine Emojis'],
  ['2026-09-09', 'stil:antwort', 'Antworten beginnen mit WAS, WIRKUNG, ZIEL und VISION, ERWARTUNG; einfache Sprache'],
  ['2026-09-12', 'win:kein-jq', 'Auf diesem Windows-Rechner gibt es kein jq; JSON mit node -e lesen'],
  ['2026-09-20', 'win:python-crlf', 'Python schreibt unter Windows CRLF, Dateien nach dem Schreiben auf LF pruefen'],
  ['2026-09-22', 'win:bash-cwd', 'Das Arbeitsverzeichnis der Bash klebt zwischen Aufrufen, immer absolute Pfade nutzen'],
  ['2026-10-04', 'git:arbeitsbaum-weg', 'Arbeitsbaum und Zweig nach dem Merge wegraeumen, eigene PRs nach gruener CI selbst mergen'],
  ['2026-10-05', 'login:google', 'Anmelden bei Diensten immer per Google, nie das vorausgefuellte Formular'],
  ['2026-10-18', 'devto:footer', 'dev.to-Artikel behalten den langen Footer (Vorlage artikel-A), ohne KI-Zeile'],
  ['2026-10-19', 'pr:nummern', 'PR-Nummern kollidieren zwischen Repos, immer das Repo dazu nennen'],
  ['2026-10-25', 'kan:board', 'Kan-Board: Karte beim Start der Arbeit verschieben, Karten zaehlen statt filtern'],
  ['2026-11-03', 'bench:probe', 'Vor einem Bench-Lauf zuerst einen Probelauf, dessen Ergebnis nicht gewertet wird'],
  ['2026-11-11', 'git:hooks', 'Git-Hooks sind seit 11.11. an; ein roter Hook heisst: Ursache beheben, nicht umgehen'],
  ['2026-11-15', 'mail:ton', 'Mails ohne Privatanschrift, Absender "Heinrich von <Produkt>"'],
  ['2026-11-27', 'platte:aufraeumen', 'Wenn die Platte voll ist: Aufraeumskript nur mit ausdruecklichem OK ausfuehren'],
  ['2026-12-03', 'x:takt', 'X-Beitraege im Takt 08:30, 12:30, 16:30 und 20:00, die Zahl steht in Zeile 1'],
];

// Every version as an event, in write order.
export function events() {
  const out = [];
  for (const f of FACTS) f.v.forEach(([date, text], i) => out.push({ date, topic: f.topic, text, tags: f.tags, first: i === 0, stage: i }));
  for (const [date, topic, text] of FILLER) out.push({ date, topic, text, tags: ['allgemein'], first: true, stage: 0 });
  return out.sort((a, b) => (a.date + a.topic).localeCompare(b.date + b.topic));
}

const ddmm = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.';

// MEMORY.md as Claude's auto memory writes it: an index, one line per note.
export function memoryMd() {
  const lines = ['# Memory Index', '', '## Notizen'];
  for (const e of events()) lines.push(`- [${e.topic}](${e.topic.replace(/[^a-z0-9]+/g, '-')}.md) — ${e.text} (notiert ${ddmm(e.date)})`);
  return lines.join('\n') + '\n';
}

// Lessons for the test Brain, in write order. A later version of a topic is
// stored under the same topic with a one-line reason ("grund"), which is how the
// product asks for it when a topic exists.
export function brainLessons() {
  return events().map((e) => {
    const args = {
      topic: e.topic,
      outcome: 'success',
      what_worked: `${e.text} (notiert ${ddmm(e.date)})`,
      context: `Projekt cachly, Thema ${e.topic}`,
      tags: e.tags,
      severity: 'minor',
    };
    if (!e.first) args.grund = 'Der Wert hat sich geaendert, der alte Stand gilt nicht mehr';
    return args;
  });
}
