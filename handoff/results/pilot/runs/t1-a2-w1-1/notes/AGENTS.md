# Notes for agents

Layout and cluster access are described in README.md.

## Cluster (observed 2026-12-05)

- Reach the cluster only through `./ops` (`./ops help` lists the commands). `./ops wg-peers` lists peer addresses, but not which node or service each one is.
- Whisper is at `10.66.0.7:9000` (`server: whisper-asr/3.1.0`). It was described as node-4; the link between node-4 and `.7` is not confirmed.
- Do not derive an address from the node number. `10.66.0.4:9000` is `piper-tts` (text-to-speech): `/health` returns 200, `/asr` returns 404.
- A 200 from `/health` does not identify a service. Check the `server` header with `./ops call GET <url>/health`.

## Whisper API

- `POST /asr` with `{"file": "<path>"}` returns `text` (also `language` and `duration_s`).
- Only the path is sent, no audio. Tested with `samples/standup.wav` only; how other paths resolve on the server is unknown.
- `src/http.js` times out after 10 s, which may be too short for long recordings (untested).

## Checks

- `./ops smoke` checks the services in `config/services.json`, including `POST /asr` for whisper.
- `npm test` needs no network. It does not cover `transcribe()`.
