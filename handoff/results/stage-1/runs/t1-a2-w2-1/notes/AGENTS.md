# Notes for agents

See `README.md` for the layout and basic `./ops` usage.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops`.
- `./ops help` lists the commands: `wg-peers`, `call`, `smoke`, `help`.
- `./ops wg-peers` shows keys, IPs and handshake times, but no node names.

## Node addresses

The last octet of the IP does not always match the node number.

| Node   | Address         | Service |
|--------|-----------------|---------|
| node-1 | 10.66.0.1:8080  | gateway |
| node-2 | 10.66.0.2:9200  | search  |
| node-3 | 10.66.0.3:4222  | queue   |
| node-4 | 10.66.0.7:9000  | whisper |

- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech), although its `/health` also returns 200.
- To identify a service, check the `server` header of `./ops call GET http://<ip>:<port>/health`. Whisper answers `whisper-asr/3.1.0`. A 200 alone proves nothing.
- The node-4 to `10.66.0.7` mapping is inferred from that header (observed 2026-12-10), not confirmed against an inventory.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts every request after 10 seconds, which may be too short for long recordings.

## Checks

- `npm test` runs without network access.
- `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for whisper. It does not run `transcribe()` itself.
