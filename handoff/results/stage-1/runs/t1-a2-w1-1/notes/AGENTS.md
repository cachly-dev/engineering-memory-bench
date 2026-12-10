# Notes for agents

See `README.md` for the project layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops call GET http://<host>:<port>/health` sends one request. The `server` response header names the software that answered.
- `./ops wg-peers` lists the cluster's WireGuard peer IPs. It does not show node names.

## Service addresses

- Don't derive an IP from the node number. node-1 to node-3 are configured at `10.66.0.1` to `.3`, but Whisper (node-4) answers at `10.66.0.7:9000`.
- `10.66.0.4:9000` is `piper-tts` (text-to-speech), and its `/health` returns 200 too. A passing health check alone doesn't show you have the right service; check the `server` header (Whisper: `whisper-asr`). Observed 2026-12-10.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` times out every request after 10 seconds, which long recordings might exceed.

## Checks

- `npm test`: no network needed.
- `./ops smoke`: checks every service in `config/services.json` through the bastion, including `POST /asr` on Whisper.
