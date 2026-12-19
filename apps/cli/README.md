# PubStudio CLI

Use Node 22.12 or later. For a checkout or workflow tarball, follow the
[Counter example](../../examples/vue-embed/README.md). Once the package is published,
install it with `npm install -g @pubstudio/cli`.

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

Run `npm ci`, `node --test` and `npm pack` from this directory. The
[workflow](../../.github/workflows/cli.yml) tests Node 22 and 24 on Linux, macOS and
Windows. Pull requests produce a tarball. Relevant pushes to main publish to `latest`.
Manual dispatch with **Publish this ref to the npm next tag** publishes a prerelease.

Configure npm trusted publishing for `@pubstudio/cli`, repository
`samatechtw/pubstudio-builder`, workflow `cli.yml`, and GitHub environment `npm`.
The workflow run number supplies the patch version.
