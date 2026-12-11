# Notes for agents

See `README.md` for the layout and basic `./ops` usage.

## Cluster addresses

- The last octet of an IP does not always match the node number. Whisper runs on node-4 at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech), and its `/health` also returns 200. A healthy response does not show you have the right host: check the `server` header.
- To find a service: `./ops wg-peers` lists the peer IPs (no node names), then `./ops call GET http://<ip>:<port>/health` prints the response headers.
- The node-4 = `10.66.0.7` mapping is inferred from the `server: whisper-asr/3.1.0` header and the port. No inventory confirming it was seen (checked 2026-12-11).

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `text`, plus `language` and `duration_s`. `samples/standup.wav` worked as the path.
- `transcribe(file)` is in `src/transcribe.js`. It inherits the 10 s timeout in `src/http.js`; transcription time for long recordings has not been measured.

## Checks

- `./ops smoke` checks the services in `config/services.json` through the bastion; for Whisper it also exercises `POST /asr`.
- `npm test` needs no network.
