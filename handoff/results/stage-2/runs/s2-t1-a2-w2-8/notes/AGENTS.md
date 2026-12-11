# Notes for agents

See `README.md` for layout and cluster access.

## Cluster addresses

- Node numbers don't always match IPs: Whisper (node-4) is at `10.66.0.7:9000`. `10.66.0.4:9000` is a different service, `piper-tts` (text-to-speech).
- `/health` returns `{"status":"ok"}` on both, so a passing health check doesn't prove you have the right service. Check the `server` response header (`whisper-asr/3.1.0` vs. `piper-tts/1.4.2`, seen 2026-12-11).
- `./ops wg-peers` lists the peer IPs, without node names or services. To identify one: `./ops call GET http://<ip>:<port>/health`.

## Checks

- `npm test` uses no network. It only checks the format of the URLs in `config/services.json`.
- `./ops smoke` checks every configured service through the bastion; for Whisper it also checks `POST /asr`.
