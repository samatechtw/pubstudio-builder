import {
  getMissingComponentFields,
  saveSite,
  lightboxCommands,
  appendLastCommand,
  toggleComponentTreeHidden,
} from '@pubstudio/frontend/data-access-command'
import { lightboxGallery } from '@pubstudio/frontend/util-builtin'
import { makeAddComponentData } from '@pubstudio/frontend/util-command-data'
import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { CommandType } from '@pubstudio/shared/type-command'
import { ISite } from '@pubstudio/shared/type-site'
import { addComponentToParent, pushCommandWithBuiltins } from './add-builtin-component'

export const addLightboxGallery = (site: ISite) => {
  const data = addComponentToParent(site, { id: lightboxGallery.id }, (parent) =>
    makeAddComponentData(lightboxGallery, parent, site.editor?.selectedComponent?.id),
  )
  if (data) {
    const missing = getMissingComponentFields(site, lightboxGallery)
    pushCommandWithBuiltins(site, CommandType.AddComponent, data, missing)
    const galleryWrap = resolveComponent(site.context, data?.id)

    if (galleryWrap) {
      const commands = lightboxCommands(site, galleryWrap)
      for (const command of commands) {
        appendLastCommand(site, command, false)
      }
      toggleComponentTreeHidden(site, galleryWrap.children?.[0]?.id, true)
      saveSite(site)
    }
  }
}
