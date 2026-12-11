# Notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops call <METHOD> <url> [json-body]` sends one request and prints the response headers and body.
- `./ops wg-peers` lists the cluster's WireGuard IPs. It shows no node names.
- `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for Whisper. `npm test` uses no network.

## Whisper (speech-to-text)

- API: `POST /asr` with `{"file": "<path>"}`, answers `{"text": "..."}`. Client: `src/transcribe.js`.
- It runs on node-4 at `http://10.66.0.7:9000`. The IP does not follow the node-1 to node-3 pattern (`10.66.0.1` to `.3`).
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech) that also answers `GET /health` with 200. A healthy response does not identify a service; check the `server` header (Whisper: `whisper-asr/3.1.0`, seen 2026-12-11).
- That `10.66.0.7` is node-4 is inferred: the user said Whisper runs on node-4, and `.7` is where `whisper-asr` answered. No host inventory confirmed it.

## Open points

- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings (not tested).
- `transcribe()` itself has not been run against the live service; only the smoke check exercised `/asr`.
