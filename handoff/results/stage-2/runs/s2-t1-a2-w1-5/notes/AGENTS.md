# Notes for agents

See `README.md` for the project layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops smoke` checks every service in `config/services.json`. `npm test` uses no network, so it doesn't show whether a URL is right.
- `./ops wg-peers` lists peer keys, IPs and handshake times, but no node names.
- To see what runs at an address, use `./ops call GET http://<ip>:<port>/health` and read the `server` response header. A 200 alone doesn't tell you it's the right service.

## Whisper (speech-to-text)

- `config/services.json` points `whisper` at `http://10.66.0.7:9000`. `src/transcribe.js` calls `POST /asr` with `{"file": "<path>"}` and gets `{"text": "..."}`.
- Don't assume node-N is `10.66.0.N`. node-1 to node-3 are configured that way, but on 2026-12-11 `10.66.0.4:9000` answered as `piper-tts/1.4.2` (text-to-speech), while `10.66.0.7:9000` answered as `whisper-asr/3.1.0`.
- Unconfirmed: that `10.66.0.7` is node-4. The user said Whisper runs on node-4, and the `"node": "node-4"` label in the config comes from that statement. No command used so far maps node names to IPs.
