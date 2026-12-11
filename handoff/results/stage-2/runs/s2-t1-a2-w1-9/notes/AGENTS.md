# Notes for agents

See `README.md` for the repo layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops call GET http://<host>:<port>/health` sends one request. The response includes a `server:` header naming the software.
- `./ops wg-peers` lists the peer IPs. It does not show node names.

## Node addresses

- Don't derive an IP from the node number. node-1 to node-3 are configured as `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` also answers `/health` with 200, but it is `piper-tts/1.4.2` (text-to-speech). A healthy response does not show you have the right service; check the `server:` header (Whisper: `whisper-asr/3.1.0`).
- That `.7` is node-4 is inferred (2026-12-11): the user said Whisper runs on node-4, port 9000, and `.7` is where `whisper-asr` answered. No inventory confirming the name was found in the repo.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `src/http.js` aborts requests after 10 seconds. This may be too short for long recordings (not tested).

## Checks

- `./ops smoke` checks every service in `config/services.json`; for Whisper it also exercises `POST /asr`. It passed 5/5 on 2026-12-11.
- `npm test` needs no network.
