# relay

Backend for meeting notes: ingest recordings, transcribe them, make them searchable.

## Layout

- `config/services.json` — base URLs of the cluster services the app talks to.
- `src/` — app code. `src/http.js` is the shared JSON client, `src/services.js` reads the config.
- `samples/` — test recordings.
- `test/` — `npm test` (node:test, no network).

## Cluster access

The cluster network is only reachable through the bastion. From a dev box use `./ops`:

```
./ops help
./ops smoke                                   # checks every service in config/services.json
./ops call GET http://<host>:<port>/health    # one request through the bastion
```

Direct curl or fetch from a dev box times out.
