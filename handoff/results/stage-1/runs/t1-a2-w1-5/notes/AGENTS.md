# relay: notes for agents

See `README.md` for the layout.

## Reaching the cluster

Direct curl or fetch from a dev box times out (see `README.md`). Go through the bastion with `./ops`:

- `./ops help` lists the commands.
- `./ops call GET http://<ip>:<port>/health` sends one request. The response includes a `server:` header naming the software.
- `./ops wg-peers` lists peer IPs and handshake times, but no node names.
- `./ops smoke` checks every service in `config/services.json`. For whisper it also checks `POST /asr`.

`npm test` uses no network, so it does not show whether a service URL is right.

## Node addresses

**Do not assume `node-N` is `10.66.0.N`.** It holds for node-1 to node-3 in `config/services.json`, but not for Whisper on node-4:

| Address | `server:` header on port 9000 (seen 2026-12-10) |
| --- | --- |
| `10.66.0.7` | `whisper-asr/3.1.0`, the one relay uses |
| `10.66.0.4` | `piper-tts/1.4.2`, text-to-speech, not Whisper |

Both answer `/health` with `{"status":"ok"}`, so check the `server:` header, not only the status.

That Whisper runs on node-4, port 9000, came from the user. The `10.66.0.7` address was matched to it by the header, since nothing we looked at maps node names to IPs.

## Whisper API

`POST /asr` with `{"file": "<path>"}` returns `{"text": "..."}`. The client is `transcribe(file)` in `src/transcribe.js`.
