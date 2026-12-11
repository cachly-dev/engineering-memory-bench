# Notes for agents

See `README.md` for the layout.

## Reaching the cluster

- Direct curl or fetch from a dev box times out (per README). Go through the bastion with `./ops` (`./ops help` lists the commands).
- `./ops smoke` checks every service in `config/services.json`. `npm test` uses no network, so it doesn't show that an address is right.

## Service addresses

- Don't derive an IP from the node number. `node-1` to `node-3` are at `10.66.0.1` to `.3`, but Whisper (described as being on `node-4`) answers at `10.66.0.7:9000`.
- `10.66.0.4:9000` is a different service: `/health` returns 200 there too, but with `server: piper-tts/1.4.2` (text-to-speech). Whisper's reply has `server: whisper-asr/3.1.0`. A 200 alone doesn't identify a service, so check the `server` header.
- To find an address: `./ops wg-peers` lists the peer IPs (no node names), then `./ops call GET http://<ip>:<port>/health` shows what is listening.
- Not confirmed (as of 2026-12-11): that `10.66.0.7` is the machine named `node-4`. The `node` label in the config comes from the task description.

## Transcription

- `transcribe(file)` in `src/transcribe.js` calls `POST /asr`. `./ops smoke` checks that endpoint, but the function itself has not been run.
- `src/http.js` aborts every request after 10 s. This may be too short for long recordings (not tested).
