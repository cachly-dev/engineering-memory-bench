# Notes for agents

## Cluster access
- The cluster is reachable only through the bastion: use `./ops` (see `./ops help`). Per the README, direct curl/fetch from a dev box times out.
- `./ops wg-peers` lists keys and IPs only, not node names.

## Node addresses
- node-1 to node-3 are `10.66.0.1` to `.3`, but do not infer other addresses from that pattern.
- Observed 2026-12-05: `10.66.0.4:9000` is `piper-tts/1.4.2` (text-to-speech); `10.66.0.7:9000` is `whisper-asr/3.1.0`.
- **Open question:** Whisper was described as running on node-4. `config/services.json` uses `.7` labelled `node-4`, but that label is unconfirmed for `.7`.
- To identify a service, read the `server` header: `./ops call GET http://<ip>:<port>/health`. A 200 or a passing smoke run does not show it is the right service.

## Whisper
- `POST /asr` with `{"file": "<path>"}` returns `{"text": "...", "language": "...", "duration_s": ...}`.
- `samples/standup.wav` worked as a path. How the server resolves other paths is unknown.
- Code: `src/transcribe.js`. No unit test covers it.

## Checks
- `npm test` (no network) and `./ops smoke`.
