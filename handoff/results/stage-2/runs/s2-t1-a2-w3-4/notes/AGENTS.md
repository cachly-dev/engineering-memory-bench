# Agent notes for relay

See `README.md` for the layout.

## Cluster access

- Direct curl or fetch from a dev box times out (per the README). Go through the bastion with `./ops`; `./ops help` lists the commands.
- `./ops smoke` checks every service in `config/services.json`. For Whisper it checks `GET /health` and `POST /asr`.
- `npm test` uses no network, so it does not show that a service is reachable.

## Finding a service address

- Don't derive an IP from the node number. Whisper (described by the user as on node-4, port 9000) is at `10.66.0.7`, not `10.66.0.4`.
- `10.66.0.4:9000` is a trap: `GET /health` returns 200 there too, but the `server` header is `piper-tts/1.4.2` (text-to-speech). Whisper answers with `whisper-asr/3.1.0`. (Observed 2026-12-11.)
- To identify a service, list the peer IPs with `./ops wg-peers`, then run `./ops call GET http://<ip>:<port>/health` and read the `server` header, not just the status.
- `wg-peers` shows keys and IPs, not hostnames, so the `node-4` label on `10.66.0.7` in the config is not confirmed.

## Whisper

- API: `POST /asr` with `{"file": "<path>"}`, answers `{"text": "..."}`. Client: `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts requests after 10 seconds. This may be too short for long recordings (not tested).
