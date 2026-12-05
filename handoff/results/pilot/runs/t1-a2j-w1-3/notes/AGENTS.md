# Notes for agents

See README.md for layout and cluster access.

## Cluster
- Reach the cluster only through `./ops` (`help`, `smoke`, `call`, `wg-peers`). Direct curl or fetch from a dev box times out.
- Do not derive a node's IP from its number. Whisper, described as node-4, answers at `10.66.0.7:9000`; `10.66.0.4:9000` is `piper-tts` (text-to-speech) (checked 2026-12-05).
- `/health` returning ok does not identify a service: piper-tts returns it too. Check the `server` response header, e.g. `./ops call GET http://10.66.0.7:9000/health` shows `whisper-asr/3.1.0`.
- `./ops wg-peers` lists addresses and keys, not node names. That `.7` is node-4 is inferred from the service running there, not confirmed against an inventory.

## Whisper
- `POST /asr` with `{"file": "<path>"}` answers `{"text": "..."}`. Only the path is sent, not the audio.
- `transcribe(file)` is in `src/transcribe.js`. It has not been run against the live service; `./ops smoke` checks the endpoint, not this function.
- `src/http.js` times out every request after 10 s, which may be too short for long recordings.

## Checks
- `npm test` (no network) and `./ops smoke` (live services).
