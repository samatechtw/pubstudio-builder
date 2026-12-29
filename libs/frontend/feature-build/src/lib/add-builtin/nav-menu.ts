import {
  pushCommand,
  setSelectedComponent,
} from '@pubstudio/frontend/data-access-command'
import {
  makeNavDropdown,
  makeNavLink,
  navLabel,
  navPart,
  navList,
  navTitle,
} from '@pubstudio/frontend/util-builtin'
import {
  makeAddComponentData,
  makeEditComponentData,
  makeRemoveComponentData,
  makeSetInputData,
} from '@pubstudio/frontend/util-command-data'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { IComponent, ISite } from '@pubstudio/shared/type-site'

export const navOwner = (item?: IComponent): IComponent | undefined => {
  let node = item
  while (node && navPart(node) !== 'nav') {
    node = node.parent
  }
  return node
}

export const navText = (item: IComponent) => {
  const el = document.createElement('template')
  el.innerHTML = navTitle(item).content ?? ''
  return el.content.textContent ?? ''
}

export const validNavUrl = (value: string) => {
  try {
    return (
      !!value.trim() &&
      ['https:', 'http:', 'mailto:', 'tel:'].includes(
        new URL(value, 'https://example.org').protocol,
      )
    )
  } catch {
    return false
  }
}

export const navActions = (site: ISite, menu: IComponent) => {
  const apply = (commands: ICommand[], focus = menu) => {
    if (commands.length && pushCommand(site, CommandType.Group, { commands })) {
      setSelectedComponent(site, focus)
    }
  }
  const move = (item: IComponent, parent: IComponent, index: number): ICommand => ({
    type: CommandType.MoveComponent,
    data: {
      from: { parentId: item.parent!.id, index: item.parent!.children!.indexOf(item) },
      to: { parentId: parent.id, index },
      selectedComponentId: menu.id,
    },
  })
  return {
    configure(name: string, is: string) {
      const data = makeSetInputData(menu, name, { is })
      if (data) {
        apply([{ type: CommandType.SetComponentInput, data }])
      }
    },
    remove(...items: IComponent[]) {
      apply(
        items.reverse().map((item) => ({
          type: CommandType.RemoveComponent,
          data: makeRemoveComponentData(site, item),
        })),
      )
    },
    reorder(item: IComponent, delta: number) {
      const parent = item.parent!
      const index = parent.children!.indexOf(item) + delta
      if (index >= 0 && index < parent.children!.length) {
        apply([move(item, parent, index)])
      }
    },
    save(
      parent: IComponent,
      target: string,
      label: string,
      url: string,
      item?: IComponent,
    ) {
      const page = site.pages[target]
      if (target === 'url' && !validNavUrl(url)) {
        return
      }
      const name = label.trim() || page?.name
      if (!name || (!page && target !== 'url' && target !== 'dropdown')) {
        return
      }
      const next =
        target === 'dropdown'
          ? makeNavDropdown(name)
          : makeNavLink(name, page?.route ?? url.trim(), page)
      const focus = navPart(parent) === 'nav-panel' ? parent.parent! : menu
      if (!item) {
        const data = makeAddComponentData(next, parent, menu.id)
        if (data?.parentId === parent.id) {
          if (page && target === site.defaults.homePage && parent === navList(menu)) {
            data.parentIndex = 0
          }
          apply([{ type: CommandType.AddComponent, data }], focus)
        }
        return
      }
      const commands: ICommand[] = []
      if (item.parent !== parent) {
        commands.push(move(item, parent, parent.children?.length ?? 0))
      }
      const title = navTitle(item)
      const content = navLabel(name)
      if (content !== title.content && name !== navText(title)) {
        commands.push({
          type: CommandType.EditComponent,
          data: makeEditComponentData(title, { content }),
        })
      }
      if (target !== 'dropdown') {
        for (const key of ['href', 'pageId', 'pageName']) {
          const input = next.inputs?.[key]
          const oldInput = item.inputs?.[key]
          const data = input
            ? makeSetInputData(item, key, input)
            : oldInput && { componentId: item.id, oldInput }
          if (data) {
            commands.push({ type: CommandType.SetComponentInput, data })
          }
        }
      }
      apply(commands, focus)
    },
  }
}
