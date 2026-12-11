# Notes for agents working on relay

See `README.md` for the layout.

## Reaching the cluster

- The cluster is only reachable through the bastion: use `./ops` (`./ops help`). Per the README, direct curl or fetch from a dev box times out.
- `./ops call GET http://<host>:<port>/health` sends one request. Its output includes the `server:` header, which names the software answering.
- `./ops wg-peers` lists peer IPs. It does not show node names.
- `./ops smoke` checks every service in `config/services.json`; for whisper it also does `POST /asr`. `npm test` uses no network.

## Service addresses

- Whisper (node-4, port 9000) is configured as `http://10.66.0.7:9000`. On 2026-12-11 it answered as `whisper-asr/3.1.0` and passed `./ops smoke`.
- Do not assume node-N is `10.66.0.N`. It matches the config for node-1 to node-3, but `10.66.0.4:9000` answered as `piper-tts/1.4.2` (text-to-speech) on 2026-12-11.
- `10.66.0.4:9000/health` returns `{"status":"ok"}` too, so a 200 from `/health` does not show you have the right service. Check the `server:` header.
- That `10.66.0.7` is node-4 is inferred from the service running there, not confirmed against an inventory.

## Whisper API

`POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Call it through `transcribe(file)` in `src/transcribe.js`.
