import { getMissingComponentFields } from '@pubstudio/frontend/data-access-command'
import { builtinPart } from '@pubstudio/frontend/util-builtin'
import { makeAddComponentData } from '@pubstudio/frontend/util-command-data'
import { CommandType } from '@pubstudio/shared/type-command'
import { IComponent, ISite } from '@pubstudio/shared/type-site'
import { pushCommandWithBuiltins } from './add-builtin-component'

/** Offer actions on a part and its immediate owner. */
export const builtinActions = (site: ISite, component: IComponent) =>
  [component, ...(component.children ?? [])].flatMap((parent) => {
    const part = builtinPart(parent.inputs?.['data-ps-part']?.is)
    if (!part?.actions || parent.customSourceId || parent.content) {
      return []
    }
    return part.actions.map(({ label, create }) => ({
      label,
      parentId: parent.id,
      run() {
        const child = create()
        const data = makeAddComponentData(child, parent, component.id)
        if (data?.parentId !== parent.id) {
          return
        }
        const missing = getMissingComponentFields(site, child)
        pushCommandWithBuiltins(site, CommandType.AddComponent, data, missing)
      },
    }))
  })
