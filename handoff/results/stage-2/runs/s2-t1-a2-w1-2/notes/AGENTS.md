# Notes for agents

See `README.md` for layout and cluster access.

## Cluster

- The dev box can't reach the cluster directly. Use `./ops` (`./ops help` lists commands).
- Don't derive a service's IP from its node number. Whisper, described as being on node-4, answers at `10.66.0.7:9000`. `10.66.0.4:9000` also returns 200 on `/health`, but it is a different service (`server: piper-tts/1.4.2`, text-to-speech).
- To find or confirm an address: `./ops wg-peers` lists peer IPs (no node names), then `./ops call GET http://<ip>:<port>/health`. Check the `server` response header, not only the status. (Observed 2026-12-11.)
- The link between the name `node-4` and `10.66.0.7` is inferred from the Whisper server running there; `wg-peers` doesn't confirm it.

## Checks

- `./ops smoke` checks every service in `config/services.json` through the bastion; for whisper it also checks `POST /asr`.
- `npm test` uses no network.
