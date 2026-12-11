# relay: notes for agents

See `README.md` for the layout. The cluster is reached through the bastion with `./ops` (`./ops help` lists the commands). `./ops smoke` checks the services in `config/services.json`; `npm test` needs no network.

## Cluster addresses

- Don't derive a service's IP from its node number. Whisper is configured as node-4 but lives at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`server: piper-tts/1.4.2`, text-to-speech), and its `/health` also returns 200. A passing health check doesn't identify a service: read the `server` header.
- To find an address: `./ops wg-peers` lists peer IPs (no node names), then `./ops call GET http://<ip>:<port>/health` shows the headers.
- That `10.66.0.7` is node-4 is an inference (seen 2026-12-11): the user said Whisper runs on node-4, port 9000, and `.7` answers there as `whisper-asr/3.1.0`. No node inventory was checked.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Client: `transcribe(file)` in `src/transcribe.js`.
- Possible problems, not tested: `src/http.js` has a 10 s timeout for all services, which long recordings may exceed; `file` is sent as a path, so the Whisper server presumably needs to be able to read it.
