---
name: pubstudio-builder
description: Inspect or edit a site in an open PubStudio Builder tab using window.PubStudio. Use for site content, components, layout and styling, not changes to Builder source code.
---

# PubStudio Builder

Use browser script evaluation in the intended builder tab. If the bridge is missing, check
for unsaved edits before reloading with `?ai=1`. This enables tools across reloads until
the user disconnects or loads `?ai=0`.

- After each load call `PubStudio.identify({client:'Codex',skill:'pubstudio-builder'})`.
  Check the site, active page and editability with `PubStudio.status()`.
- Inspect `PubStudio.read({tree:{depth:2}})`. Use `describeTools({read:true})` and
  `describeTools({ops:['addComponent']})` on PubStudio for focused schemas.
- Read resolved styles before overriding a mixin. Set desktop values first and override
  smaller breakpoints as needed. Use margin and padding shorthands.
- For editable markup use `insertHtml` with one root and inline styles. For a composite
  use `insertBuiltin` with a sourceId from `read({builtins:true})`. Use `addComponent`
  for recursive children, site copies and custom instances.
- Await `PubStudio.apply({label,ops:[{op,input}],save:'immediate'})`. Use returned
  `result.createdComponentTrees` to target descendants in later calls. Each batch is one
  undo step. Live sites may publish edits immediately.
- On failure check `result.partial` before retrying. Inspect the applied prefix and use
  `PubStudio.history({action:'undo'})` only if that batch is still the latest edit and
  should be rolled back.
- Check `result.saveError` and the status fields `lastSaveError` and `lastSavedAt`.
  A successful apply alone does not confirm persistence. Verify the changed subtree and
  its rendered layout at the requested sizes.
