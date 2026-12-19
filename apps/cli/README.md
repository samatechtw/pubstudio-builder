# PubStudio CLI

Install with `npm install -g @pubstudio/cli` on Node 22.12 or later.
See the [Counter example](../../examples/vue-embed/README.md) for local builds and metadata.

Open **Add → Vue components → Connect a local project** in a hosted site's builder.
Choose **Generate link command**. Run it from your project root within ten minutes,
then push or watch.

```sh
pubstudio link <pairing-code> --api <platform-origin>
pubstudio components push ./src/Counter.vue
pubstudio components watch ./src/Counter.vue
```

- Push registers a library version. Watch also rebuilds on dependency or metadata changes.
  Each distinct version consumes site storage. Publishing is a separate builder action.
- Use `--key my-counter` to keep the same key when renaming a file.
- Set `PUBSTUDIO_ENV` before linking to keep separate links for different environments.
  CI can supply the project link and set `PUBSTUDIO_TOKEN` to its upload credential.
- Use **Disconnect projects** to revoke all links for a site. Generate a new code to relink.

## Development and release

- Run `npm ci`, `node --test` and `npm pack` in this directory.
- The [CLI workflow](../../.github/workflows/cli.yml) builds a tarball for pull requests.
  Relevant pushes to main publish `0.1.<run number>` to `latest`. Manual releases use `next`.
- npm trusted publishing requires `samatechtw/pubstudio-builder`, workflow `cli.yml`,
  environment `npm` and permission for direct `npm publish`.
