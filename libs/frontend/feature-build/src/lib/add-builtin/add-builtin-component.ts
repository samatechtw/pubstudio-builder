import {
  appendLastCommand,
  commandsWithBuiltins,
  getMissingBuiltinFields,
  IPushCommandWithBuiltins,
  popupCommands,
  pushCommand,
  saveSite,
} from '@pubstudio/frontend/data-access-command'
import { getActivePage } from '@pubstudio/frontend/feature-site-store'
import { BuilderDragDataType } from '@pubstudio/frontend/type-builder'
import {
  makeAddBuiltinComponentData,
  makeAddInstanceData,
  makeAddImageData,
  makeAddLinkData,
} from '@pubstudio/frontend/util-command-data'
import { popupId } from '@pubstudio/frontend/util-ids'
import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { CommandType } from '@pubstudio/shared/type-command'
import { IAddComponentData, ICommandGroupData } from '@pubstudio/shared/type-command-data'
import { IComponent, ISite } from '@pubstudio/shared/type-site'

export interface IAddComponentOptions {
  id: string
  parentId?: string
  parentIndex?: number
  content?: string
}

export const addBuiltinComponentData = (site: ISite, data: IAddComponentData) => {
  const missing = getMissingBuiltinFields(site, data.sourceId)
  pushCommandWithBuiltins(site, CommandType.AddComponent, data, missing)
  if (data.sourceId === popupId && data.id) {
    for (const command of popupCommands(site, site.context.components[data.id])) {
      appendLastCommand(site, command, false)
    }
    saveSite(site)
  }
}

export const addComponentToParent = (
  site: ISite,
  options: IAddComponentOptions,
  addData: (parent: IComponent) => IAddComponentData | undefined,
): IAddComponentData | undefined => {
  const activePage = getActivePage(site)
  if (!activePage) {
    return
  }
  const { parentId, parentIndex } = options

  let parent: IComponent | undefined
  if (parentId) {
    parent = resolveComponent(site.context, parentId)
  }
  parent = parent ?? site.editor?.selectedComponent ?? activePage.root

  const data = addData(parent)
  if (data) {
    if (parentIndex !== undefined && parentIndex >= 0) {
      data.parentIndex = parentIndex
    }
  }
  return data
}

export const addCustomInstance = (site: ISite, options: IAddComponentOptions) => {
  const data = addComponentToParent(site, options, (parent) =>
    makeAddInstanceData(site, options.id, parent, site.editor?.selectedComponent?.id),
  )
  if (data) {
    pushCommand(site, CommandType.AddComponent, data)
  }
  return data?.id
}

export const addBuiltinComponent = (
  site: ISite,
  options: IAddComponentOptions,
): string | undefined => {
  const data = addComponentToParent(site, options, (parent) =>
    makeAddBuiltinComponentData(
      options.id,
      parent,
      site.editor?.selectedComponent?.id,
      site.pages[site.defaults.homePage],
    ),
  )
  if (data) {
    addBuiltinComponentData(site, data)
  }
  return data?.id
}

export const addDroppedComponent = (
  site: ISite,
  dragType: BuilderDragDataType,
  options: IAddComponentOptions,
): string | undefined => {
  const data = addComponentToParent(site, options, (parent) => {
    if (dragType === BuilderDragDataType.LinkAsset) {
      return makeAddLinkData(site, parent, {
        src: options.id,
        openInNewTab: true,
        text: options.content ?? 'Link Text',
      })
    } else {
      return makeAddImageData(site, parent, options.id)
    }
  })
  if (data) {
    addBuiltinComponentData(site, data)
  }
  return data?.id
}

export const pushCommandWithBuiltins = <Data>(
  site: ISite,
  type: CommandType,
  data: Data,
  builtins: IPushCommandWithBuiltins,
) => {
  const commands = commandsWithBuiltins(site, type, data, builtins)
  pushCommand(site, CommandType.Group, { commands } as ICommandGroupData)
}
