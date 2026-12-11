# Notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out. Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops call GET http://<host>:<port>/health` sends one request. `./ops wg-peers` lists peer IPs, without node names.
- `./ops smoke` checks every service in `config/services.json`; for whisper it also does `POST /asr`. `npm test` uses no network.

## Node addresses

- Don't derive an IP from the node number. Whisper (node-4) is at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service (`piper-tts/1.4.2`, text-to-speech), yet its `/health` also returns `{"status":"ok"}`.
- To identify a service, read the `server` response header (Whisper: `whisper-asr/3.1.0`).
- The node-4 to `10.66.0.7` match (as of 2026-12-11) is inferred from the task description and that header; no node inventory confirmed it.
