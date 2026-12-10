# Notes for agents

See `README.md` for the layout and cluster access (everything goes through `./ops`; direct curl or fetch from a dev box times out).

## Finding a service's address

- Don't derive the IP from the node number. Whisper is described as running on node-4, but answers at `10.66.0.7:9000`. `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`) whose `/health` also returns 200 `{"status":"ok"}`.
- So a passing health check doesn't prove you have the right host. Check the `server:` response header: `./ops call GET http://<ip>:<port>/health` (Whisper: `whisper-asr/3.1.0`).
- `./ops wg-peers` lists peer IPs only, not node names. The `node-4` label on the `whisper` entry in `config/services.json` comes from the user's description; nothing seen so far confirms that `10.66.0.7` is node-4.

(Observed 2026-12-10.)

## Checks

- `npm test` uses no network.
- `./ops smoke` checks every service in `config/services.json`, including `POST /asr` for Whisper. It does not run the app code, so `transcribe()` in `src/transcribe.js` has not been run against the live service.
