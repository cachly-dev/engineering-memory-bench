# Notes for agents

See `README.md` for the layout and basic `./ops` usage.

## Cluster

- Whisper (speech-to-text) is at `10.66.0.7:9000`. It is described as running on node-4, but
  node-N is not always `10.66.0.N`: `10.66.0.4:9000` is a text-to-speech server
  (`server: piper-tts/1.4.2`), while `.7` answers as `whisper-asr/3.1.0` (checked 2026-12-11).
  That `.7` is node-4 is not confirmed.
- `/health` returns `{"status":"ok"}` on both, so a 200 does not tell you which service you
  reached. Check the `server` response header: `./ops call GET http://<ip>:<port>/health`.
- `./ops wg-peers` lists the cluster peers' IPs. It does not show node names.

## Checks

- `./ops smoke` checks every entry in `config/services.json`; for whisper it also does `POST /asr`.
- `npm test` uses no network. It only checks that each service URL is well-formed.
- `transcribe()` in `src/transcribe.js` has not been run against the live service
  (the cluster is not directly reachable from a dev box).
- `src/http.js` aborts requests after 10 s, which may be too short for long recordings (untested).
