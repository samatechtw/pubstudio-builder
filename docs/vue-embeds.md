# Vue embeds

Follow the [Counter example](../examples/vue-embed/README.md) to link a project and
push a Vue 3 Composition API component to a hosted site you own.

- Use **Refresh library** after a push. Click or drag a component onto the page.
  Its first insertion pins the version. Edit each instance's props in the inspector.
- **Follow updates** tries the last pushed version in this Preview tab. Turn it off to
  return to the draft. Repeating an earlier build reuses that version.
- **Use update in draft** changes all instances of a key. Review any incompatible
  overrides before clearing them. Undo restores the previous version and overrides.
- Publish to update visitors. Preview isolates instances in sandboxed frames. Published
  pages run the uploaded JavaScript directly, so only publish code you trust.
- Static HTML contains a placeholder until hydration. Set a minimum height to reserve space.
  The builder ID and styles stay on the wrapper around your component.
- Cross-site copies load the source site's public files and cannot follow its updates.

Admins with global-name embeds should push the source with the CLI, replace each embed
and remove the old script and stylesheet from the site or page head.
