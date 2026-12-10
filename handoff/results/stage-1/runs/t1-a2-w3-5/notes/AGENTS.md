# Notes for agents

See README.md for the layout.

## Cluster access

- The cluster is only reachable through the bastion: use `./ops` (`./ops help` lists the commands). Direct curl or fetch from a dev box times out (see README.md).
- `npm test` uses no network. `./ops smoke` checks the services in `config/services.json`.

## Node addresses

- Don't derive a node's IP from its number. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service, `piper-tts` (text-to-speech), and its `/health` also returns 200. A passing health check doesn't prove the address is right: check the `server` response header.
  `./ops call GET http://10.66.0.7:9000/health` showed `server: whisper-asr/3.1.0` (2026-12-10).
- `./ops wg-peers` lists IPs without node names. That `.7` is node-4 is inferred from Whisper answering there (the user said Whisper runs on node-4); it has not been checked against an inventory.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The wrapper is `transcribe(file)` in `src/transcribe.js`.
- `./ops smoke` passed for `/health` and `/asr` (2026-12-10). `transcribe()` itself has not been run against the live service.
- `src/http.js` aborts requests after 10 s, which may be too short for long recordings (not tested).
