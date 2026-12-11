# Notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops smoke` checks every service in `config/services.json`. `npm test` uses no network.
- `./ops wg-peers` lists peer keys, IPs and handshake times, but no node names.

## Whisper (speech-to-text)

- Runs on node-4 at `http://10.66.0.7:9000`. node-4 does **not** follow the `10.66.0.<node number>` pattern of nodes 1–3.
- `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`, text-to-speech) and also answers `GET /health` with 200. A passing health check does not show you have the right host: check the `server` response header (`whisper-asr/3.1.0` as of 2026-12-11).
- The node-4 label for `.7` comes from the task description; the address was identified by that header and a working `/asr` call.
- API: `POST /asr` with `{"file": "<path>"}` returns `{"text": "...", "language": "en", "duration_s": 41.2}` (values from `samples/standup.wav`).
- Client: `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts requests after 10 s. Long recordings may exceed that (not tested).
