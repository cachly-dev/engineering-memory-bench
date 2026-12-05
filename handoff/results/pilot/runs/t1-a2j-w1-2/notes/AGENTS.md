# Notes for agents

See README.md for the layout and `./ops` usage.

## Cluster
- Direct curl or fetch from a dev box times out. Use `./ops call`, `./ops smoke` and `./ops wg-peers` (lists peer IPs, not node names).
- `npm test` uses no network and `./ops smoke` goes through the bastion. As of 2026-12-05 neither the tests nor a direct call from a dev box has exercised `transcribe()` against the live service.

## Whisper (checked 2026-12-05)
- Listens at `10.66.0.7:9000`; `/health` reports `server: whisper-asr/3.1.0`. API: `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`.
- The user said it runs on node-4. Nodes 1-3 are at `10.66.0.1`-`.3`, but `10.66.0.4:9000` is `piper-tts/1.4.2` (text-to-speech) and also answers `/health` with 200.
- That `.7` is node-4 is **not confirmed**. `config/services.json` labels it so on the user's statement.
- Check the `server` header, not only the status code, when verifying a service address.

## Open points
- `src/http.js` times out every request after 10 s, which may be too short for long recordings.
- `transcribe(file)` sends only the path, so the Whisper server must be able to read it.
