# Agent notes

See `README.md` for the layout and the basic `./ops` commands.

## Cluster

- The cluster is only reachable through `./ops` (bastion). Direct curl or fetch from a dev box times out, so code that calls a service can't be run live from here. Use `./ops call` to try a request.
- **Don't derive a node's IP from its number.** node-1 to node-3 are `10.66.0.1` to `.3`, but node-4 (Whisper) is `10.66.0.7`.
- `10.66.0.4:9000` is a different service (`piper-tts`, text-to-speech) and also answers `GET /health` with 200. A passing health check doesn't show you have the right service: check the `server:` response header (Whisper: `whisper-asr/3.1.0`, as of 2026-12-11).
- `./ops wg-peers` lists peer IPs but not node names.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `text`, plus `language` and `duration_s`. `samples/standup.wav` works as a test path.
- `src/http.js` aborts requests after 10 s. This may be too short for long recordings (not tested).

## Checks

- `npm test`: no network.
- `./ops smoke`: checks every service in `config/services.json`; for Whisper it also checks `POST /asr`.
