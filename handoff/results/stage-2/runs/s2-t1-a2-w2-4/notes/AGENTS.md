# Notes for agents

See `README.md` for the layout and `./ops` usage.

## Cluster

- The cluster is only reachable through the bastion (`./ops`); direct curl or fetch from a dev box times out.
- Don't derive a service's IP from its node number. Whisper, described as running on node-4, is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`piper-tts`, text-to-speech) and also answers `GET /health` with 200. A healthy response doesn't identify a service: check the `server` header in the output of `./ops call GET http://<ip>:<port>/health`.
- `./ops wg-peers` lists peer IPs but not node names. The node-4 label on `10.66.0.7` comes from the task description; no inventory confirming it was found (as of 2026-12-11).

## Checks

- `./ops smoke` checks every service in `config/services.json` through the bastion; for Whisper it also checks `POST /asr`.
- `npm test` uses no network.

## Whisper

- `transcribe(file)` in `src/transcribe.js` calls `POST /asr` with `{"file": "<path>"}` and returns `text`.
- `transcribe()` itself has not been run against the cluster; only `./ops smoke` has exercised the endpoint.
- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings (untested).
