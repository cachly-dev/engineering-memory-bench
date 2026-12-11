# relay: notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Go through the bastion with `./ops` (per the README, direct curl or fetch from a dev box times out). `./ops help` lists the commands.
- `npm test` needs no network. `./ops smoke` checks the live services in `config/services.json`.

## Service addresses

- **Whisper is at `10.66.0.7:9000`, although node-1 to node-3 are at `10.66.0.1` to `.3`.** Do not "correct" it to `.4`.
- `10.66.0.4:9000` is a different service, text-to-speech (`server: piper-tts/1.4.2`).
- Both answer `GET /health` with `{"status":"ok"}`. To tell them apart, check the `server` header: `./ops call GET http://<ip>:9000/health`. Whisper reports `whisper-asr/3.1.0`.
- `./ops wg-peers` lists peer IPs but not node names. The user said Whisper runs on node-4; that `.7` is node-4 is inferred from this and not confirmed.

Observed 2026-12-11.

## Whisper API

`POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`. `./ops smoke` passed its `POST /asr` check; `transcribe()` itself has not been run against the live service.
