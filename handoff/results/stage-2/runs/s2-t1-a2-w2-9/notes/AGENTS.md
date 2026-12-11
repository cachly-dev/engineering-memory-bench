# Notes for agents

See `README.md` for the project layout.

## Cluster access

- Dev boxes can't reach the cluster directly (curl/fetch time out). Go through the bastion with `./ops`; `./ops help` lists the commands.
- `npm test` uses no network. `./ops smoke` checks every service in `config/services.json`.

## Node addresses

- Don't derive an IP from the node number. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`, text-to-speech). Its `/health` also returns 200 `{"status":"ok"}`, so a passing health check doesn't show you have the right host. Check the `server` response header (`whisper-asr/3.1.0` for Whisper, seen 2026-12-11):
  `./ops call GET http://10.66.0.7:9000/health`
- `./ops wg-peers` lists peer IPs without node names. That `.7` is node-4 is inferred from the user saying Whisper runs on node-4 and from that header; no inventory confirmed it.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Wrapper: `transcribe(file)` in `src/transcribe.js`.
