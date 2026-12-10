# relay: notes for agents

See `README.md` for the layout and `./ops` usage.

## Cluster

- The cluster is reachable only through the bastion: use `./ops`. Per the README, direct curl or fetch from a dev box times out, so code that calls a service can't be run live from here.
- **Don't derive a node's IP from its number.** node-1 to node-3 are `10.66.0.1` to `.3`, but node-4 (Whisper) is configured at `10.66.0.7`.
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech) and still answers `GET /health` with 200. A healthy response doesn't prove you have the right service: check the `server` header.
- `./ops wg-peers` lists peer keys, IPs and handshakes, but no node names. To identify a host, run `./ops call GET http://<ip>:<port>/health` and read the `server` header. `10.66.0.7:9000` reported `whisper-asr/3.1.0` (checked 2026-12-10).

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The wrapper is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts every request after 10 s. This may be too short for long recordings (not tested).

## Checks

- `./ops smoke`: checks every service in `config/services.json` through the bastion; for Whisper it also checks `POST /asr`.
- `npm test`: offline; it checks the URL format in the config, not `transcribe()`.
