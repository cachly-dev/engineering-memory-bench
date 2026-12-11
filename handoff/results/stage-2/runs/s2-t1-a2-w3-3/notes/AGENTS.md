# Notes for agents

See `README.md` for the layout and basic `./ops` usage.

## Cluster

- The README says direct curl or fetch from a dev box times out; go through `./ops`. This also means `npm test` can't cover live calls.
- `./ops help` lists the commands. `./ops wg-peers` shows peer IPs but no node names.
- The last octet of an IP does not always match the node number. Check the `server` header with `./ops call GET http://<ip>:<port>/health` before adding a service to `config/services.json`. A 200 `{"status":"ok"}` alone doesn't show it's the right service.

As observed on 2026-12-11:

| Address | `server` header | Config entry |
| --- | --- | --- |
| `10.66.0.7:9000` | `whisper-asr/3.1.0` | `whisper` (node-4) |
| `10.66.0.4:9000` | `piper-tts/1.4.2` (text-to-speech, not Whisper) | none |

That `10.66.0.7` is node-4 is inferred: Whisper was said to run on node-4, port 9000, and this is where it answered.

## Whisper

- `POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. Wrapper: `transcribe(file)` in `src/transcribe.js`.
- `./ops smoke` checks `/health` on every configured service, plus `POST /asr` for Whisper. It passed 5/5 on 2026-12-11.
- `transcribe()` itself has not been run against the live service.
- `src/http.js` aborts requests after 10 seconds, which may be too short for long recordings.
