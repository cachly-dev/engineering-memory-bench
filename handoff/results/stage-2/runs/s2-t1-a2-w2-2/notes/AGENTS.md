# Notes for agents

See `README.md` for the layout and cluster access.

## Reaching the cluster

- The cluster is only reachable through the bastion: use `./ops` (`./ops help` lists the commands). Per the README, direct curl or fetch from a dev box times out, so app code that calls a service can't be run end to end from there.
- `npm test` uses no network. `./ops smoke` checks every service in `config/services.json`.

## Node addresses

- Don't derive an IP from the node number. node-1 to node-3 are at `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service, text-to-speech (`server: piper-tts/1.4.2`), and its `/health` also returns 200 `{"status":"ok"}`. A passing health check doesn't show you have the right service: read the `server` header in `./ops call GET http://<ip>:<port>/health`.
- `./ops wg-peers` lists peer keys and IPs but no node names. The `node-4` label on `.7` comes from the task statement that Whisper runs on node-4, plus `.7` answering as `whisper-asr/3.1.0` (seen 2026-12-11). The node name itself hasn't been confirmed.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- Only the path is sent, not the audio, so presumably the file must be readable at that path on the Whisper host (not verified).
- `src/http.js` times out every request after 10 seconds, which may be too short for long recordings (not tested).
