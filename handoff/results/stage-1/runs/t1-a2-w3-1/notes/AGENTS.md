# Notes for agents

See `README.md` for the layout. `npm test` runs offline and does not contact any service.

## Reaching the cluster

- Direct curl or fetch from a dev box times out; go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops smoke` checks every service in `config/services.json`. For `whisper` it checks `GET /health` and `POST /asr`.
- `./ops wg-peers` lists WireGuard peers by key and IP only, without node names.

## Whisper (speech-to-text)

- It answers at `http://10.66.0.7:9000`, **not** at `10.66.0.4`, although it was described as running on node-4 and node-1 to node-3 are at `.1` to `.3`.
- Observed on 2026-12-10 with `./ops call GET http://<ip>:9000/health`:
  - `10.66.0.4`: 200 `{"status":"ok"}`, header `server: piper-tts/1.4.2` (text-to-speech)
  - `10.66.0.7`: 200 `{"status":"ok"}`, header `server: whisper-asr/3.1.0`
- A 200 from `/health` therefore doesn't show that you have the right service. Check the `server` header.
- Unconfirmed: the `"node": "node-4"` label on the `whisper` entry comes from the task description. Whether node-4 really has the address `.7`, or Whisper runs on another node, is not known.
- API: `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `src/transcribe.js`.
- `src/http.js` aborts every request after 10 seconds. This may be too short for long recordings (not tested).
