# relay

Backend for meeting notes. See README.md for the layout.

## Commands

- `npm test`: unit tests (node:test, no network).
- `./ops smoke`: checks every service in `config/services.json` through the bastion.
- `./ops call <METHOD> <url> [json-body]`: one HTTP request through the bastion.
- `./ops wg-peers`: lists the cluster's WireGuard peers (keys, IPs, handshakes; no node names).
- `./ops help`: lists the commands.

Direct curl or fetch to the cluster from a dev box times out (per README.md).

## Whisper integration: not working yet (as of 2026-12-11)

`src/transcribe.js` calls `POST /asr` on the `whisper` entry in `config/services.json`.
`./ops smoke` fails 1 of 5 checks: `POST /asr` returns 404.

- The task said Whisper runs on node-4, port 9000, but gave no IP.
- `http://10.66.0.4:9000` in the config is a **guess** from the pattern node-N = 10.66.0.N seen for nodes 1-3.
- `POST /asr` there answers with `server: piper-tts/1.4.2`, a text-to-speech server, not Whisper.
- `GET /health` there returns ok, so a passing health check does not show which service is listening.
- `./ops wg-peers` lists 10.66.0.1-4 and also 10.66.0.7. Which node 10.66.0.7 is has not been established, and no request was sent to it.

Next step: get Whisper's actual address from the user or whoever runs the cluster, update `config/services.json`, and run `./ops smoke`.
