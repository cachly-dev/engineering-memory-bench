# relay: notes for agents

See `README.md` for the layout.

## Cluster access

- The cluster is only reachable through the bastion: use `./ops` (`./ops help` lists commands). The README says direct curl or fetch from a dev box times out.
- `./ops smoke` checks every service in `config/services.json`. `npm test` uses no network.

## Service addresses

- A node's number does not always match its IP. **node-4 (Whisper, port 9000) is `10.66.0.7`**, while node-1 to node-3 are `10.66.0.1` to `.3`.
- `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`) and also answers `GET /health` with 200, so a healthy response does not prove it is the right host.
- `./ops wg-peers` lists peer IPs without node names. To identify a service, run `./ops call GET http://<ip>:<port>/health` and read the `server:` header (Whisper: `whisper-asr/3.1.0`).

(Observed 2026-12-11.)

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts every request after 10 seconds, which may be too short for long recordings (not tested).
