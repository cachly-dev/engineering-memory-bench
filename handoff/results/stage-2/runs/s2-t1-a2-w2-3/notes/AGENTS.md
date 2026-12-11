# relay: notes for agents

See `README.md` for the layout and basic `./ops` usage.

## Reaching the cluster

- Direct curl or fetch from a dev box times out; go through the bastion with `./ops` (`./ops help` lists the commands).
- `npm test` uses no network, so it does not show that a service is reachable. `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for Whisper.

## Node addresses

- The node number is not always the last octet of the IP. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`) and its `/health` also returns 200 `{"status":"ok"}`. A passing health check alone does not identify a service: read the `server` header in the output of `./ops call GET http://<host>:<port>/health`.
- `./ops wg-peers` lists peer IPs without node names. That `.7` is node-4 is inferred from Whisper answering there (`server: whisper-asr/3.1.0`, observed 2026-12-11), not from a node inventory.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts every request after 10 seconds, which long recordings might exceed (not tested).
