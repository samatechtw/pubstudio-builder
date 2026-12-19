# Push Counter to a hosted site

Use Node 22.12 or later. Run `npm run cli:npm` here to install the published CLI.
For a local build, run `npm ci --prefix ../../apps/cli` and `npm run cli:local` instead.
For a prerelease, use `npm run cli:next` or install the workflow tarball with
`npm install --no-save <path-to-tarball>`.

1. For staging or local testing, set `PUBSTUDIO_ENV=staging` or `PUBSTUDIO_ENV=local`
   in your shell and keep it set for all commands.
2. In a site you own, open **Add → Vue components → Connect a local project**.
   Generate and copy the link command. Run it here within ten minutes, prefixed with
   `npm exec --` to use the installed CLI.
3. Run `npm run push` once or `npm run watch` while editing.
   Append `-- --key my-counter` to override the filename-based key.
4. Choose **Refresh library**, add Counter and edit its label under **Inputs**.
   [Preview, update the draft and publish](../../docs/vue-embeds.md).

Project links in `.pubstudio/` contain the API origin, site ID, site name and builder URL.
Keep credentials separate in `$XDG_CONFIG_HOME/pubstudio` (default `~/.config/pubstudio`)
or use `PUBSTUDIO_TOKEN` in CI.

## Optional prop metadata

Add `Counter.pubstudio.json` alongside the component.

```json
{
  "displayName": "Counter",
  "props": { "label": { "label": "Label" } }
}
```

The CLI infers the string type and default from Counter. For props it cannot infer,
provide a `type` of `string`, `number` or `boolean` and optionally `required`, `default`
and `label`. If Vue computes a default, supply a literal `default` of the same type in
the JSON file. The build must fit in 2 MiB including the manifest (up to 64 KiB).
Dynamic imports are unsupported.
