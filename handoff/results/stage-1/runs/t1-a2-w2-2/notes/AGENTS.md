# Notes for agents

See `README.md` for the project layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops call GET http://<host>:<port>/health` sends one request. `./ops smoke` checks every service in `config/services.json`.
- `npm test` uses no network, so it does not show that a service URL is right.

## Finding a service's address

- Do not derive the IP from the node number. node-1 to node-3 are at `10.66.0.1` to `.3`, but Whisper on node-4 is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service, text-to-speech (`piper-tts/1.4.2`), and its `/health` also returns 200 (seen 2026-12-10).
- So a healthy `/health` is not enough: check the `server` response header. Whisper answered `whisper-asr/3.1.0`.
- `./ops wg-peers` lists peer IPs and handshake times, not node names.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Client: `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts requests after 10 seconds. Long recordings might need more; this has not been tested.
