import {
  builtinBehaviors,
  getBuiltinComponent,
  navDisclosure,
  navMenuCss,
} from '@pubstudio/frontend/util-builtin'
import { clone } from '@pubstudio/frontend/util-component'
import { setHiddenId, toggleHiddenId } from '@pubstudio/frontend/util-ids'
import { resolveBehavior, resolveStyle } from '@pubstudio/frontend/util-resolve'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ISetBehaviorData } from '@pubstudio/shared/type-command-data'
import { IComponent, ISite } from '@pubstudio/shared/type-site'
import { makeEventCommand } from './command-helpers'
import { toggleComponentHidden } from './editor-helpers'
import { makeAddBuiltinStyleMixin } from './make-command-data'

// Get builtin mixins and behaviors from a component & children that have not
// been added to the site
export const getMissingBuiltinFields = (
  site: ISite,
  componentId: string | undefined,
): IMissingComponentFields => {
  const builtinComponent = getBuiltinComponent(componentId)
  if (!builtinComponent) {
    return { mixinIds: [], behaviorIds: [] }
  }
  return getMissingComponentFields(site, builtinComponent)
}

const removeDuplicates = (arr: string[]): string[] => {
  return Array.from(new Set(arr))
}

interface IMissingComponentFields {
  mixinIds: string[]
  behaviorIds: string[]
}
export const getMissingComponentFields = (
  site: ISite,
  component: IComponent,
): IMissingComponentFields => {
  // Iterate component/children and get mixins
  const stack = [component]
  let mixins: string[] = []
  let behaviors: string[] = []
  while (stack.length > 0) {
    const cmp = stack.pop()
    if (cmp?.style.mixins) {
      mixins = [...mixins, ...cmp.style.mixins]
    }
    if (cmp?.events) {
      for (const event of Object.values(cmp.events)) {
        behaviors = [...behaviors, ...event.behaviors.map((b) => b.behaviorId)]
      }
    }
    if (cmp?.children) {
      stack.push(...cmp.children)
    }
  }
  return {
    mixinIds: removeDuplicates(mixins.filter((id) => !resolveStyle(site.context, id))),
    behaviorIds: removeDuplicates(
      behaviors.filter((id) => !resolveBehavior(site.context, id)),
    ),
  }
}

export interface IPushCommandWithBuiltins {
  mixinIds?: string[]
  behaviorIds?: string[]
}

export const commandsWithBuiltins = <Data>(
  site: ISite,
  type: CommandType,
  data: Data,
  builtins: IPushCommandWithBuiltins,
) => {
  const commands: ICommand[] = [{ type, data }]

  builtins.mixinIds?.forEach((mixinId) => {
    const styleCmd = makeAddBuiltinStyleMixin(site.context, mixinId)
    if (styleCmd) {
      commands.push(styleCmd)
    }
  })
  builtins.behaviorIds?.forEach((behaviorId) => {
    const behavior = builtinBehaviors[behaviorId]
    const alreadyExists = !!resolveBehavior(site.context, behaviorId)
    if (!alreadyExists) {
      if (
        behaviorId === navDisclosure.id &&
        !site.context.globalStyles.BuiltinNavigation
      ) {
        commands.push({
          type: CommandType.SetGlobalStyle,
          data: { name: 'BuiltinNavigation', newStyle: { style: navMenuCss } },
        })
      }
      const addBehaviorData: ISetBehaviorData = {
        newBehavior: clone(behavior),
      }
      commands.push({
        type: CommandType.SetBehavior,
        data: addBehaviorData,
      })
    }
  })

  return commands
}

/** Wire the controls after AddComponent has allocated the dialog id. */
export function* popupCommands(site: ISite, popup: IComponent): Generator<ICommand> {
  const [open, dialog] = popup.children ?? []
  const close = dialog?.children?.[0]?.children?.[0]
  if (!open || !dialog || !close) {
    return
  }

  const id = dialog.id
  toggleComponentHidden(site.editor, id, true)
  for (const target of [dialog, close]) {
    yield makeEventCommand(site, target, {
      name: 'click',
      behaviors: [{ behaviorId: setHiddenId, args: { id, hide: true } }],
    })
  }
  yield makeEventCommand(site, open, {
    name: 'click',
    behaviors: [{ behaviorId: toggleHiddenId, args: { id } }],
  })
}
