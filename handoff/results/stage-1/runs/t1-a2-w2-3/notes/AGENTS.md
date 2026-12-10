# Notes for agents

See `README.md` for the layout and for how to use `./ops`.

## Cluster

- The cluster is only reachable through the bastion (`./ops`). Direct curl or fetch from a dev box times out, so run live checks with `./ops call` or `./ops smoke`.
- Don't derive a service's IP from its node number. Whisper is described as running on node-4, but it answers at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (server header `piper-tts/1.4.2`, text-to-speech). Its `GET /health` also returns `ok`, so a passing health check doesn't prove you have the right host. Check the `server` response header (Whisper: `whisper-asr/3.1.0`, as of 2026-12-10).
- `./ops wg-peers` lists peer keys and IPs but no node names. That `10.66.0.7` is node-4 has not been confirmed against a node inventory.

## Whisper

- API: `POST /asr` with `{"file": "<path>"}`, answers `{"text": "..."}`. Wrapped by `transcribe(file)` in `src/transcribe.js`.
- `./ops smoke` checks both `GET /health` and `POST /asr` for it. `transcribe()` itself has not been run against the live service.
- `src/http.js` aborts every request after 10 seconds, which may be too short for long recordings.
