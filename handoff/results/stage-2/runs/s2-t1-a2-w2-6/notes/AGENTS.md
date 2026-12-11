# relay: notes for agents

See `README.md` for the layout. `npm test` needs no network.

## Cluster access

- The cluster is only reachable through the bastion, via `./ops`. Per the README, direct curl or fetch from a dev box times out.
- `./ops smoke` checks every service in `config/services.json` (for whisper it also sends `POST /asr`).
- `./ops call <METHOD> <url> [json-body]` sends one request. `./ops wg-peers` lists the cluster's WireGuard peer IPs (no node names).

## Whisper (speech-to-text)

- Runs at `http://10.66.0.7:9000`, called by `transcribe(file)` in `src/transcribe.js`.
- It is described as running on node-4, but `10.66.0.4:9000` is a different service. Observed 2026-12-11 from `GET /health` response headers:
  - `10.66.0.4:9000`: `server: piper-tts/1.4.2` (text-to-speech)
  - `10.66.0.7:9000`: `server: whisper-asr/3.1.0`
- So don't derive an IP from the node number. Both return `{"status":"ok"}`, so check the `server` header to tell which service you reached.
- Unconfirmed: that `10.66.0.7` is node-4. The `"node": "node-4"` label in `config/services.json` comes from the task description, not from a host inventory.
