# Notes for agents working on relay

## Cluster access

- The cluster is only reachable through the bastion: use `./ops` (`./ops help` lists commands). Direct curl or fetch from a dev box times out (see README).
- `./ops smoke` checks every service in `config/services.json`. For whisper it also checks `POST /asr`.

## Finding a service's address

- Don't derive the IP from the node number. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` runs `piper-tts` (text-to-speech), and its `GET /health` returns 200 too. A healthy response doesn't show you have the right service.
- `./ops wg-peers` lists peer IPs, without node names. `./ops call GET http://<ip>:<port>/health` prints the `server` header, which names the software (e.g. `whisper-asr/3.1.0`).
- The "node-4 = `10.66.0.7`" mapping is inferred from that header and the statement that Whisper runs on node-4. It hasn't been checked against a node inventory (observed 2026-12-10).

## Whisper

- `POST /asr` takes `{"file": "<path>"}` and returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
- `transcribe()` itself has not been run against the live service; `./ops smoke` and `npm test` passed.
- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings (untested).
