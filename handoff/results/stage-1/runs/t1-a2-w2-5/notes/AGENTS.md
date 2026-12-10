# Notes for agents working on relay

See README.md for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops smoke` checks every service in `config/services.json`. `npm test` needs no network.
- `./ops call GET http://<ip>:<port>/health` sends a single request.

## Node addresses

- **node-4 (Whisper) is `10.66.0.7`, not `10.66.0.4`.** The last octet does not always match the node number.
- `10.66.0.4:9000` is `piper-tts` (text-to-speech). Its `/health` also returns 200, so a healthy response does not prove you have the right service. Check the `server` response header; Whisper sends `whisper-asr/...` (3.1.0 as of 2026-12-10).
- `./ops wg-peers` lists peer IPs but no node names.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The wrapper is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts every request after 10 seconds. This may be too short for long recordings (not tested).
