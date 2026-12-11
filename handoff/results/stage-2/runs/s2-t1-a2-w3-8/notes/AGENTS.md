# Notes for agents

See README.md for the layout and basic `./ops` usage.

## Reaching the cluster

- The cluster is only reachable through the bastion: use `./ops`. Per the README, direct curl or fetch from a dev box times out.
- `./ops help` lists the commands. `./ops wg-peers` lists the peer IPs (no node names).
- `./ops call GET http://<ip>:<port>/health` shows the response headers; the `server` header says which software is answering.

## Node addresses

- **node-4 (Whisper) is `10.66.0.7:9000`, not `10.66.0.4`.** node-1 to node-3 match their last octet, node-4 does not.
- `10.66.0.4:9000` is a different service, `piper-tts/1.4.2` (text-to-speech). Its `/health` also returns ok, so a passing health check does not prove the address is right. `10.66.0.7:9000` answers as `whisper-asr/3.1.0`.
- The node-4 to `.7` match rests on Whisper being said to run on node-4 and on that `server` header (checked 2026-12-11). `wg-peers` does not confirm node names.

## Whisper

- API: `POST /asr` with `{"file": "<path>"}`, answers `{"text": "..."}`. Wrapper: `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` times out all requests after 10 s, which may be too short for long recordings (not tested).

## Checks

- `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for Whisper. It passed 5/5 on 2026-12-11.
- `npm test` uses no network. `transcribe()` itself has no test and has not been run against the service.
