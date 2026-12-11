# Notes for agents working on relay

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `npm test` uses no network. `./ops smoke` checks every service in `config/services.json`.

## Finding a service's address

- Node numbers don't always match IP addresses. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a text-to-speech server (`server: piper-tts/1.4.2`). Its `/health` returns 200 too, so a healthy response doesn't show you have the right service.
- `./ops wg-peers` lists peer IPs without node names. To identify a service, read the `server` header from `./ops call GET http://<ip>:<port>/health`.
- That `.7` is node-4 is inferred: Whisper was said to run on node-4, and `.7` answers as `whisper-asr/3.1.0` (observed 2026-12-11).

## Whisper

- `POST /asr` takes `{"file": "<path>"}` and returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- Only the path is sent, not the audio, so the file presumably has to be readable by the Whisper server.
- `./ops smoke` passed for `/health` and `POST /asr` on 2026-12-11. `transcribe()` itself has not been run against the live service.
