# Notes for agents

See `README.md` for the project layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops wg-peers` lists the cluster's peer IPs. It does not show node names.
- `./ops call GET http://<ip>:<port>/health` shows the response headers, including `server`.

## Whisper (speech-to-text)

- It runs on node-4 at `http://10.66.0.7:9000`, **not** `10.66.0.4`, although nodes 1–3 are at `10.66.0.1`–`.3`.
- `10.66.0.4:9000` is `piper-tts` (text-to-speech). Its `/health` also returns 200, so check the `server` header: Whisper answers as `whisper-asr` (3.1.0 on 2026-12-11).
- The node-4 name comes from the task description. The `.7` address was identified by its `server` header; nothing seen so far maps the name to the IP directly.
- API: `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `src/transcribe.js`.

## Checking changes

- `npm test` runs without network access.
- `./ops smoke` checks every service in `config/services.json`; for Whisper it also checks `POST /asr`. It passed on 2026-12-11.
- `transcribe()` itself has not been run against the live service.
- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings (not tested).
