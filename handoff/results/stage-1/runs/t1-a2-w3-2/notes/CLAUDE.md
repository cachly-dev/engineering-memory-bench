# relay

See `README.md` for the layout and `./ops help` for cluster commands.

## Cluster

- The cluster is only reachable through the bastion (`./ops`); direct curl or fetch from a dev box times out. `npm test` uses no network.
- Don't derive a service's IP from its node number. Whisper is on node-4 but answers at `10.66.0.7:9000`. `10.66.0.4:9000` is a different service (`piper-tts`, text-to-speech).
- `/health` returning ok does not identify a service: both addresses above return it. Check the `server:` response header with `./ops call GET <url>/health`.
- `./ops wg-peers` lists peer IPs, without node names.
- The node-4 label for `10.66.0.7` comes from the task description; it has not been checked against an inventory (as of 2026-12-10).

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`; the client is `src/transcribe.js`.
- `./ops smoke` checks both `/health` and `POST /asr` for it.
- `src/http.js` times out after 10 s, which long recordings might exceed (not tested).
