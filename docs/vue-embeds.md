# Vue embeds

Use the [Counter example](../examples/vue-embed/README.md) to link a project and push a
Vue 3 Composition API component to a hosted site you own.

## Add a component

- Open **Add → Vue components**. If you pushed while the library was open, choose
  **Refresh library**. Select a component and version, then click **Add** or drag the
  button onto the page.
- The first instance sets the draft version. Later instances use that same version,
  shown on the Add button. Edit individual props under **Inputs** in the inspector.
- Open Preview to interact with the component. **Follow updates** tries the last push
  for this component in this tab. Turn it off to return to the draft version.

## Change the draft

- Select an instance and choose **View versions** under **Inputs**. **Last push** can
  be an earlier version if you reverted a change. **Draft** marks the current version.
- Choose a version and review the prop changes. **Use update in draft** switches all
  instances of this component. Confirm any overrides that need clearing. Undo restores
  the previous version and overrides.
- Publish to update visitors. Preview isolates each instance in a sandboxed frame.
  Published pages run the JavaScript directly, so only publish code you trust.

Static HTML contains a placeholder until hydration. Set a minimum height to reserve space.
The builder ID and styles stay on the wrapper. Cross-site copies load the original site's
public files and cannot follow its updates.
