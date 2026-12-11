# Notes for agents

See `README.md` for layout and cluster access.

## Cluster

- The cluster is only reachable through the bastion (`./ops`, see `./ops help`). Direct curl or fetch from a dev box times out.
- Don't derive a node's IP from its number. Whisper is configured as node-4 at `10.66.0.7:9000`, while `10.66.0.4:9000` runs `piper-tts` (text-to-speech).
- `/health` returns `{"status":"ok"}` on both. To tell which service is answering, read the `server` header in the output of `./ops call GET <url>/health` (Whisper: `whisper-asr/3.1.0`, seen 2026-12-11).
- `./ops wg-peers` lists peer IPs, without node names or services.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `text`, plus `language` and `duration_s`. `{"file":"samples/standup.wav"}` worked through `./ops call`.
- `src/http.js` aborts every request after 10 s, which may be too short for long recordings (not tested).

## Checks

- `npm test`: no network.
- `./ops smoke`: checks the services in `config/services.json` through the bastion, including `POST /asr` for Whisper. It does not run the code in `src/`.
