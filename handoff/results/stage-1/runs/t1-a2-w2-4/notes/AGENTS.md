# relay: notes for agents

See `README.md` for layout and `./ops` usage.

## Reaching the cluster

- Direct curl/fetch from a dev box times out; go through the bastion with `./ops` (`./ops help` lists commands).
- `npm test` uses no network. `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for whisper.

## Service addresses

- Do not derive an IP from the node number. Whisper is on node-4 but answers at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech). Its `/health` returns 200, so a healthy response alone does not show you have the right host.
- To identify a service, check the `server` header: `./ops call GET http://<ip>:<port>/health`. Whisper reports `whisper-asr/3.1.0`.
- `./ops wg-peers` lists peer IPs but no node names. The node-4 to `10.66.0.7` mapping is inferred from the `server` header (observed 2026-12-10), not confirmed against a node inventory.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`; wrapper: `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts requests after 10 s, which may be too short for long recordings (not tested).
