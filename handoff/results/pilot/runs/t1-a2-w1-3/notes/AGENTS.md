# Notes for agents

See README.md for layout and basic `./ops` usage.

## Cluster
- The cluster is reachable only through the bastion (`./ops`); direct curl/fetch from a dev box times out.
- Do not derive an IP from the node number. node-1 to node-3 are `10.66.0.1` to `.3`, but Whisper (node-4) answers at `10.66.0.7:9000`.
- `10.66.0.4:9000` is `piper-tts` (text-to-speech), not Whisper. Its `/health` also returns ok.
- `./ops wg-peers` lists peer IPs without node names. To identify a service, run `./ops call GET http://<ip>:<port>/health` and read the `server` header.
- That `10.66.0.7` is node-4 is inferred (user said Whisper runs on node-4; `.7` identifies as `whisper-asr/3.1.0`, seen 2026-12-05). Not confirmed by a node listing.

## Whisper
- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Code: `src/transcribe.js`.
- Only the path is sent. Not verified: which paths the Whisper server can read.
- `src/http.js` times out after 10 s for all services; long recordings may exceed that (untested).

## Checks
- `npm test`: local, no network.
- `./ops smoke`: checks the services in `config/services.json` through the bastion.
