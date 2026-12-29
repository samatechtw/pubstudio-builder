import { IVueEmbedBundle } from '@pubstudio/shared/type-site'

type Prop = IVueEmbedBundle['manifest']['props'][string]
const describe = (prop: Prop) =>
  [
    prop.type,
    prop.required ? 'required' : 'optional',
    prop.default !== undefined && 'default ' + JSON.stringify(prop.default),
    prop.label && 'label ' + prop.label,
  ]
    .filter(Boolean)
    .join(', ')

export function propChanges(pinned: IVueEmbedBundle, selected: IVueEmbedBundle) {
  const before = pinned.manifest.props
  const after = selected.manifest.props
  const names = new Set([...Object.keys(before), ...Object.keys(after)])
  return [...names].flatMap((name) => {
    if (!Object.hasOwn(before, name)) {
      return [`Added ${name} (${describe(after[name])})`]
    }
    if (!Object.hasOwn(after, name)) {
      return [`Removed ${name}`]
    }
    const from = describe(before[name])
    const to = describe(after[name])
    return from === to ? [] : [`${name} changed from ${from} to ${to}`]
  })
}
