import { ISite, IVueEmbedBundle } from '@pubstudio/shared/type-site'

interface PinChange {
  key: string
  before?: IVueEmbedBundle
  after: IVueEmbedBundle
}
function setVersion(
  site: ISite,
  key: string,
  expected?: IVueEmbedBundle,
  next?: IVueEmbedBundle,
) {
  const pins = (site.context.vueComponents ??= {})
  if (pins[key]?.js !== expected?.js) {
    throw Error('The selected component version changed')
  }
  if (next) {
    pins[key] = next
  } else {
    delete pins[key]
  }
}
export const applyVueVersion = (site: ISite, change: PinChange) =>
  setVersion(site, change.key, change.before, change.after)
export const undoVueVersion = (site: ISite, change: PinChange) =>
  setVersion(site, change.key, change.after, change.before)
