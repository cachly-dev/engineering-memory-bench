# relay: notes for agents

See `README.md` for the layout. `npm test` needs no network.

## Cluster access

- The cluster is only reachable through the bastion (per `README.md`, direct curl or fetch from a dev box times out). Use `./ops help`, `./ops smoke`, `./ops call GET <url>`.
- `./ops smoke` checks every service in `config/services.json`. For whisper it checks `GET /health` and `POST /asr`.

## Finding a service's address

- Don't derive the IP from the node number. Whisper (node-4) is at `10.66.0.7:9000`, although node-1 to node-3 are at `.1` to `.3`.
- `10.66.0.4:9000` is a different service, `piper-tts` (text-to-speech). Its `/health` also returns 200 `{"status":"ok"}`, so check the `server` response header to see what is answering. Whisper reports `whisper-asr/3.1.0` (seen 2026-12-10).
- `./ops wg-peers` lists IPs and handshake times, not node names. That `.7` is node-4 is inferred: the user said Whisper runs on node-4, and `.7` is where Whisper answered.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Client: `transcribe(file)` in `src/transcribe.js`.

Not verified:

- `transcribe()` itself has not been run against the service; only the smoke checks have.
- Only the path is sent, so the file presumably has to be readable on the Whisper node.
- `src/http.js` times out after 10 s, which may be too short for long recordings.
