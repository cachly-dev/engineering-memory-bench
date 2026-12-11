# relay: notes for agents

See `README.md` for layout and cluster access.

## Cluster access
- The cluster is only reachable through the bastion: use `./ops` (`./ops help`). Per the README, direct curl/fetch from a dev box times out.
- `npm test` uses no network, so it says nothing about whether a service works.
- `./ops wg-peers` lists peer IPs and handshakes, not node names. `config/services.json` maps node-1..3 to 10.66.0.1..3.

## Whisper integration: not working yet (checked 2026-12-11)
- Intended API (from the user): Whisper on node-4, port 9000, `POST /asr` with `{"file": "<path>"}`, returns `{"text": "..."}`.
- Done: `whisper` entry in `config/services.json`, `transcribe(file)` in `src/transcribe.js`.
- `./ops smoke` fails 1 of 5: `POST /asr` on http://10.66.0.4:9000 returns 404.
- That address identifies itself as `piper-tts` 1.4.2 (text-to-speech), both in the `server` header and at `GET /`.
- Its `GET /health` passes, so a green health check does not show that the right service is there.
- 10.66.0.4 for node-4 is inferred from the numbering pattern, not confirmed.
- `wg-peers` also lists 10.66.0.7. I have not probed it and don't know what it runs.
- Open question for the user: which host and port actually run Whisper?
