# Agent notes for relay

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out (per the README). Go through the bastion with `./ops`.
- `./ops help` lists the commands. `./ops wg-peers` lists the WireGuard peers and their IPs (no node names).
- `./ops call GET http://<ip>:<port>/health` prints the response headers. The `server` header shows which software is answering.
- `./ops smoke` checks every service in `config/services.json`. `npm test` uses no network.

## Whisper (speech-to-text)

- It is at `http://10.66.0.7:9000`, **not** `10.66.0.4`, although node-1 to node-3 are at `.1` to `.3`.
- Seen on 2026-12-11: `10.66.0.7:9000/health` answered with `server: whisper-asr/3.1.0`. `10.66.0.4:9000/health` also returned 200 OK, but with `server: piper-tts/1.4.2` (text-to-speech), so a passing health check alone does not show the address is right.
- The name `node-4` for Whisper comes from the task description. Nothing checked so far maps that name to `10.66.0.7`.
- API: `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Client: `transcribe(file)` in `src/transcribe.js`.
- `./ops smoke` passed for both `/health` and `POST /asr` on 2026-12-11. `transcribe()` itself has not been run.
- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings (untested).
