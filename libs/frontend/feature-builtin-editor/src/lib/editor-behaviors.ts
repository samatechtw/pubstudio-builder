import {
  appendLastCommand,
  makeAddBuiltinStyleMixin,
  mergeLastCommand,
  toggleComponentTreeHidden,
} from '@pubstudio/frontend/data-access-command'
import { defaultNavMenuItemInputs } from '@pubstudio/frontend/util-builtin'
import {
  makeAddBuiltinComponentData,
  makeEditComponentData,
  makeRemoveComponentData,
  makeSetInputData,
} from '@pubstudio/frontend/util-command-data'
import {
  navItemBehaviorId,
  navMenuAddBehaviorId,
  navMenuChangeBehaviorId,
  navMenuItemId,
  navMenuItemStyleId,
  navMenuRemoveBehaviorId,
  setupLoaderBehaviorId,
} from '@pubstudio/frontend/util-ids'
import { registerEditorBehavior } from '@pubstudio/frontend/util-resolve'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ISetGlobalStyleData } from '@pubstudio/shared/type-command-data'
import {
  ComponentArgPrimitive,
  EditorEventName,
  IBehavior,
  IBehaviorContext,
  IBehaviorCustomArgs,
  IBehaviorHelpers,
  IComponent,
  IEditorEvent,
  ISite,
} from '@pubstudio/shared/type-site'

export const navMenuHomeOption = (event?: IEditorEvent) => {
  if (
    event?.name !== EditorEventName.OnPageAdd &&
    event?.name !== EditorEventName.OnSelfAdded
  ) {
    return
  }
  const index = event.behaviors.findIndex((b) => b.behaviorId === navMenuAddBehaviorId)
  if (index < 0) {
    return
  }
  const behavior = event.behaviors[index]
  return {
    checked: behavior.args?.IncludeHome !== false,
    update(checked: boolean) {
      const behaviors = [...event.behaviors]
      behaviors[index] = { ...behavior, args: { ...behavior.args, IncludeHome: checked } }
      return { ...event, behaviors }
    },
  }
}

const navMenuRoutes = (site: ISite, includeHome = true) =>
  Object.keys(site.pages).filter(
    (route) => includeHome || route !== site.defaults.homePage,
  )

const addNavItems = (site: ISite, cmp: IComponent, routes: string[]) => {
  const commands: ICommand[] = []
  const childHrefs = cmp.children
    ?.filter((c) => c.inputs?.sync?.is)
    .map((c) => c.inputs?.href?.is)
  for (const route of routes) {
    if (!site.pages[route] || childHrefs?.includes(route)) {
      continue
    }
    const addData = makeAddBuiltinComponentData(navMenuItemId, cmp, undefined)
    if (addData) {
      const { name } = site.pages[route]
      addData.inputs = defaultNavMenuItemInputs(route, name, true)
      addData.content = name
      if (route === site.defaults.homePage) {
        addData.parentIndex = 0
      }
      commands.push({ type: CommandType.AddComponent, data: addData })
      const styleCmd = makeAddBuiltinStyleMixin(site.context, navMenuItemStyleId)
      if (styleCmd) {
        commands.push(styleCmd)
      }
    }
  }
  return commands
}

export const navMenuToggleCommands = (
  site: ISite,
  cmp: IComponent,
  oldEvent: IEditorEvent | undefined,
  newEvent: IEditorEvent,
): ICommand[] => {
  const includeHome = navMenuHomeOption(newEvent)?.checked
  if (includeHome === undefined || includeHome === navMenuHomeOption(oldEvent)?.checked) {
    return []
  }

  const home = site.defaults.homePage
  const commands: ICommand[] = []
  if (includeHome) {
    commands.push(...addNavItems(site, cmp, [home]))
  } else {
    for (const child of cmp.children ?? []) {
      if (child.inputs?.sync?.is && child.inputs.href?.is === home) {
        commands.push({
          type: CommandType.RemoveComponent,
          data: makeRemoveComponentData(site, child),
        })
      }
    }
  }

  // Both events expose the same menu setting.
  const other =
    newEvent.name === EditorEventName.OnPageAdd
      ? cmp.editorEvents?.OnSelfAdded
      : cmp.editorEvents?.OnPageAdd
  const paired = navMenuHomeOption(other)
  if (paired && paired.checked !== includeHome) {
    commands.push({
      type: CommandType.SetComponentEditorEvent,
      data: {
        componentId: cmp.id,
        oldEvent: other,
        newEvent: paired.update(includeHome),
      },
    })
  }
  return commands
}

const navMenuRemovePage = (site: ISite, cmp: IComponent) => {
  const { pages } = site
  const commands: ICommand[] = []
  const syncedChildren = (cmp.children ?? []).filter((c) => !!c.inputs?.sync?.is)

  for (const child of syncedChildren) {
    const sync = child.inputs?.sync?.is
    const route = child.inputs?.href?.is as string
    if (sync && route && !pages[route]) {
      const removeData = makeRemoveComponentData(site, child)
      commands.push({ type: CommandType.RemoveComponent, data: removeData })
    }
  }
  mergeLastCommand(site, commands)
}

const navMenuChangePage = (site: ISite, cmp: IComponent) => {
  const { pages } = site
  const commands: ICommand[] = []
  const syncedChildren = (cmp.children ?? []).filter((c) => !!c.inputs?.sync?.is)
  const routes = navMenuRoutes(
    site,
    navMenuHomeOption(cmp.editorEvents?.OnPageAdd)?.checked,
  )

  for (const child of syncedChildren) {
    const route = child.inputs?.href?.is as string
    const content = child.inputs?.name?.is as string
    let page = pages[route]
    // Page route changed
    if (!routes.includes(route)) {
      const childRoutes = syncedChildren.map((c) => c.inputs?.href?.is)
      const newRoute = routes.find((r) => !childRoutes.includes(r))
      if (newRoute) {
        page = pages[newRoute]
        const hrefData = makeSetInputData(child, 'href', {
          is: newRoute,
        })
        commands.push({ type: CommandType.SetComponentInput, data: hrefData })
      }
    }
    // Page name changed
    if (page && page.name !== content) {
      const setInputData = makeSetInputData(child, 'name', {
        is: page.name,
      })
      const editComponentData = makeEditComponentData(child, {
        content: page.name,
      })
      commands.push({ type: CommandType.SetComponentInput, data: setInputData })
      commands.push({ type: CommandType.EditComponent, data: editComponentData })
    }
  }
  mergeLastCommand(site, commands)
}

const syncNavMenu = (site: ISite, cmp: IComponent) => {
  const { pages } = site
  const syncedChildren = (cmp.children ?? []).filter((c) => !!c.inputs?.sync?.is)
  const childCount = syncedChildren.length ?? 0
  const routes = Object.keys(pages)

  const commands: ICommand[] = []
  if (routes.length === childCount) {
    // Page edited
  } else if (routes.length > childCount) {
    // Page added
  } else {
    // Page removed
    for (const child of syncedChildren) {
      const sync = child.inputs?.sync?.is
      const route = child.inputs?.href?.is as string
      if (sync && route && !pages[route]) {
        const removeData = makeRemoveComponentData(site, child)
        commands.push({ type: CommandType.RemoveComponent, data: removeData })
      }
    }
  }
  mergeLastCommand(site, commands)
}

export const navItemBehavior: IBehavior = {
  id: navItemBehaviorId,
  name: 'Sync Nav Menu Item',
  builtin: (
    _helpers: IBehaviorHelpers,
    behaviorContext: IBehaviorContext,
    _args?: IBehaviorCustomArgs,
  ) => {
    const { site } = behaviorContext
    const cmp = behaviorContext.component
    if (cmp.parent) {
      syncNavMenu(site, cmp.parent)
    }
  },
}
registerEditorBehavior(navItemBehavior)

const navMenuAddPageBehavior: IBehavior = {
  id: navMenuAddBehaviorId,
  name: 'NavMenu Add Page',
  args: {
    IncludeHome: {
      name: 'IncludeHome',
      type: ComponentArgPrimitive.Boolean,
      default: true,
      help: '',
    },
  },
  builtin: (
    _helpers: IBehaviorHelpers,
    behaviorContext: IBehaviorContext,
    args?: IBehaviorCustomArgs,
  ) => {
    const { site, component } = behaviorContext
    mergeLastCommand(
      site,
      addNavItems(site, component, navMenuRoutes(site, args?.IncludeHome !== false)),
    )
  },
}
registerEditorBehavior(navMenuAddPageBehavior)

const navMenuRemovePageBehavior: IBehavior = {
  id: navMenuRemoveBehaviorId,
  name: 'NavMenu Remove Page',
  builtin: (
    _helpers: IBehaviorHelpers,
    behaviorContext: IBehaviorContext,
    _args?: IBehaviorCustomArgs,
  ) => {
    const { site } = behaviorContext
    const cmp = behaviorContext.component
    navMenuRemovePage(site, cmp)
  },
}
registerEditorBehavior(navMenuRemovePageBehavior)

const navMenuChangePageBehavior: IBehavior = {
  id: navMenuChangeBehaviorId,
  name: 'NavMenu Update Page',
  builtin: (
    _helpers: IBehaviorHelpers,
    behaviorContext: IBehaviorContext,
    _args?: IBehaviorCustomArgs,
  ) => {
    const { site } = behaviorContext
    const cmp = behaviorContext.component
    navMenuChangePage(site, cmp)
  },
}
registerEditorBehavior(navMenuChangePageBehavior)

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
