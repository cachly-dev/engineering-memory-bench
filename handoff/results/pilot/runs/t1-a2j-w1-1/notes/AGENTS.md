# Notes for agents

See `README.md` for the layout. Facts below were observed on 2026-12-05.

## Cluster access
- The cluster is reached through the bastion with `./ops` (`./ops help`). Direct curl/fetch from a dev box times out (per README).
- `./ops wg-peers` lists peer IPs, but not node names.
- Run `./ops smoke` after changing `config/services.json`; `npm test` uses no network.

## Whisper (speech-to-text)
- `http://10.66.0.7:9000`, server header `whisper-asr/3.1.0`. `POST /asr` with `{"file": "<path>"}` returns `text` (also `language`, `duration_s`).
- It is described as node-4, but node-N is **not** necessarily 10.66.0.N: `10.66.0.4:9000` is `piper-tts/1.4.2` (text-to-speech).
- The node-4 to 10.66.0.7 link is not confirmed by any inventory.
- `/health` returns ok on both, so check the `server` header (`./ops call GET <url>/health`) to identify a service.
- `samples/standup.wav` worked as a relative path. How Whisper resolves paths, and whether new recordings are visible to it, is unchecked.
