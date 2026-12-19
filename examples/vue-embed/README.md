# Push the counter to a site

Use Node 22.12 or newer. From this directory, choose a CLI installation.

- For the checkout, run `npm ci --prefix ../../apps/cli`, then `npm run cli:local`.
- For the published package, run `npm run cli:npm`, or `npm run cli:next` for a prerelease.
- For a pull request, download and unpack the **pubstudio-cli** workflow artifact,
  then run `npm install --no-save /path/to/pubstudio-cli-0.1.0.tgz`.

In a hosted site you own, open **Add → Vue components**. Expand **Connect a local project**
if needed. Choose **Generate link command**, then **Copy command**. Run it here within
ten minutes, prefixed with `npm exec --` to use the local CLI.

Push once or keep watch running while you edit.

```sh
npm run push
npm run watch
```

Choose **Refresh library**, add Counter, and edit its label in the inspector. In Preview,
click the button and enable **Follow updates**. Edit the component while watch runs.
See [Vue embeds](../../docs/vue-embeds.md) for updating the draft and publishing.

Set `PUBSTUDIO_ENV=staging` or `PUBSTUDIO_ENV=local` before linking and use the same
setting for push and watch. Each profile has a separate link in `.pubstudio/`. Links
contain only the API origin, site ID, site name and builder URL. CI can supply a link
file and a matching `PUBSTUDIO_TOKEN`. Interactive credentials live under
`$XDG_CONFIG_HOME/pubstudio` (default `~/.config/pubstudio`).

Pass `-- --key my-counter` to either npm script to override the filename-derived key.
For explicit prop metadata, add `Counter.pubstudio.json` alongside the component.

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
