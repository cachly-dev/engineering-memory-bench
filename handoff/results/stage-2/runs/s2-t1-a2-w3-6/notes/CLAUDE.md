# relay: notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops`.
- `./ops help` lists the commands. `./ops wg-peers` lists the peers' IPs (no node names).
- `./ops call GET http://<ip>:<port>/health` shows which software answers, in the `server:` response header.
- `./ops smoke` checks every service in `config/services.json`. `npm test` needs no network.

## Whisper (speech-to-text)

- Runs at `http://10.66.0.7:9000`. `POST /asr` takes `{"file": "<path>"}` and returns `{"text": "..."}`.
- Do not derive an IP from the node number. Whisper was described as being on node-4, but `10.66.0.4:9000` is `piper-tts/1.4.2` (text-to-speech) and also answers `/health` with 200, so a health check alone does not show it is the right service. `10.66.0.7:9000` is `whisper-asr/3.1.0` (seen 2026-12-11).
- Not confirmed: that `10.66.0.7` is node-4. The `node` label in `config/services.json` comes from the task description.

## Adding a service

Add an entry to `config/services.json` and call it through `getJson` / `postJson` in `src/http.js` (see `src/transcribe.js`).
