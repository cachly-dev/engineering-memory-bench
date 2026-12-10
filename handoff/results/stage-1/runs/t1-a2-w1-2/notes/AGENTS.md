# Agent notes for relay

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops`.
- `./ops help` lists the commands. `./ops call GET <url>/health` shows the response headers, and `./ops wg-peers` lists peer IPs (without node names).
- `./ops smoke` checks every service in `config/services.json`; for whisper it also checks `POST /asr`.
- `npm test` needs no network and does not show that a service URL is correct.

## Node addresses

- **Whisper (node-4) is at `10.66.0.7:9000`, not `10.66.0.4`.** node-1 to node-3 are at `10.66.0.1` to `.3`, but node-4 breaks the pattern.
- `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`, text-to-speech) whose `/health` also returns 200. A healthy response is not enough: check the `server` header (Whisper: `whisper-asr/3.1.0`).
- Observed 2026-12-10. The node-4 name for Whisper came from the user; the address was identified by that header.

## Open point

- `src/http.js` times out every request after 10 s, which may be too short for transcribing long recordings (not tested).
