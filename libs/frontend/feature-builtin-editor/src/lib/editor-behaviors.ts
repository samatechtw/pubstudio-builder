import {
  appendLastCommand,
  mergeLastCommand,
  toggleComponentTreeHidden,
} from '@pubstudio/frontend/data-access-command'
import { navEntries, navLabel } from '@pubstudio/frontend/util-builtin'
import {
  makeEditComponentData,
  makeRemoveComponentData,
  makeSetInputData,
} from '@pubstudio/frontend/util-command-data'
import {
  navMenuChangeBehaviorId,
  setupLoaderBehaviorId,
} from '@pubstudio/frontend/util-ids'
import { registerEditorBehavior } from '@pubstudio/frontend/util-resolve'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ISetGlobalStyleData } from '@pubstudio/shared/type-command-data'
import {
  IBehavior,
  IBehaviorContext,
  IBehaviorCustomArgs,
  IBehaviorHelpers,
  IComponent,
  ISite,
} from '@pubstudio/shared/type-site'

export const reconcileNavMenu = (site: ISite, menu: IComponent): ICommand[] => {
  const pages = new Map(Object.values(site.pages).map((page) => [page.root.id, page]))
  const commands: ICommand[] = []
  // Remove siblings from the end so undo restores their original positions.
  for (const { item } of navEntries(menu).reverse()) {
    const pageId = item.inputs?.pageId?.is
    if (typeof pageId !== 'string') {
      continue
    }
    const page = pages.get(pageId)
    if (!page) {
      commands.push({
        type: CommandType.RemoveComponent,
        data: makeRemoveComponentData(site, item),
      })
      continue
    }
    const oldName = item.inputs?.pageName?.is
    if (
      typeof oldName === 'string' &&
      oldName !== page.name &&
      item.content === navLabel(oldName)
    ) {
      commands.push({
        type: CommandType.EditComponent,
        data: makeEditComponentData(item, { content: navLabel(page.name) }),
      })
    }
    for (const [key, is] of Object.entries({ href: page.route, pageName: page.name })) {
      const data = makeSetInputData(item, key, { is })
      if (data) {
        commands.push({ type: CommandType.SetComponentInput, data })
      }
    }
  }
  return commands
}

registerEditorBehavior({
  id: navMenuChangeBehaviorId,
  name: 'Sync navigation links',
  builtin: (_, { site, component }) => {
    mergeLastCommand(site, reconcileNavMenu(site, component))
  },
})

export const setupLoaderBehavior: IBehavior = {
  id: setupLoaderBehaviorId,
  name: 'Setup Loader',
  builtin: (
    _helpers: IBehaviorHelpers,
    behaviorContext: IBehaviorContext,
    _args?: IBehaviorCustomArgs,
  ) => {
    const { site } = behaviorContext
    const loader = behaviorContext.component
    let hasScaleStyle = false
    for (const [name, data] of Object.entries(site.context.globalStyles)) {
      if (name === 'BuiltinScale' || data.style.includes('@keyframes scale {')) {
        hasScaleStyle = true
      }
    }
    if (!hasScaleStyle) {
      const addStyleData: ISetGlobalStyleData = {
        name: 'BuiltinScale',
        newStyle: {
          style: `@keyframes scale {
    0% {
      transform: scale(0);
    }
    100% {
      transform: scale(1);
    }
  }`,
        },
      }
      const command = {
        type: CommandType.SetGlobalStyle,
        data: addStyleData,
      }
      appendLastCommand(site, command)
    }
    // Hide loader in the UI
    if (loader?.id) {
      toggleComponentTreeHidden(site, loader?.id, true)
    }
  },
}
registerEditorBehavior(setupLoaderBehavior)
