import {
  enterComponentEdit,
  redoCommand,
  setSelectedComponent,
  undoLastCommand,
} from '@pubstudio/frontend/data-access-command'
import { navMenuHomeOption } from '@pubstudio/frontend/feature-builtin-editor'
import { initializeSiteStore } from '@pubstudio/frontend/feature-site-store-init'
import { h1, imageCarousel, navMenu, popup } from '@pubstudio/frontend/util-builtin'
import { stringifySite } from '@pubstudio/frontend/util-site-store'
import { addBuiltinComponent } from './add-builtin/add-builtin-component'
import { builtinActions } from './add-builtin/builtin-actions'
import { IUseBuild, useBuild } from './use-build'

describe('Use Build', () => {
  let build: IUseBuild

  beforeEach(async () => {
    build = useBuild()
    // Initialize scratch site
    await initializeSiteStore({ siteId: undefined })
  })

  it('add a builtin component, redo, and undo', () => {
    expect(build.site.value.context.nextId).toEqual(1)

    addBuiltinComponent(build.site.value, { id: h1.id })

    expect(build.site.value.context.nextId).toEqual(2)

    // Site snapshot
    const siteStr = stringifySite(build.site.value)

    // Undo and redo
    undoLastCommand(build.site.value)
    expect(build.site.value.context.nextId).toEqual(1)
    redoCommand(build.site.value)

    expect(build.site.value.context.nextId).toEqual(2)
    expect(siteStr).toEqual(stringifySite(build.site.value))
  })

  it('keeps the current home page out of a synced menu when the home route changes', () => {
    const site = build.site.value
    const home = site.defaults.homePage
    const id = addBuiltinComponent(site, { id: navMenu.id })!
    const menu = site.context.components[id]
    setSelectedComponent(site, menu)
    const option = navMenuHomeOption(menu.editorEvents?.OnPageAdd)!
    const event = option.update(false)
    build.updateSelectedComponentEditorEvent(event.name, event)
    expect(menu.children).toBeUndefined()

    build.addPage({ name: 'Blog', route: '/blog', head: {}, public: true })
    const links = () => menu.children?.map((child) => child.inputs?.href.is)
    expect(links()).toEqual(['/blog'])
    build.setHomePage('/blog')
    expect(links()).toEqual([home])
    undoLastCommand(site)
    expect(links()).toEqual(['/blog'])
  })

  it('adds slides from the owner or renamed track as one undoable edit', () => {
    const site = build.site.value
    const id = addBuiltinComponent(site, { id: imageCarousel.id })!
    const owner = site.context.components[id]
    const track = owner.children![0]
    track.name = 'Photos'
    for (const selected of [owner, track]) {
      const [action] = builtinActions(site, selected)
      expect(action.label).toBe('build.add_slide')
      const count = track.children!.length
      action.run()
      const added = track.children!.at(-1)!
      expect(track.children).toHaveLength(count + 1)
      expect(added.inputs?.src.is).toContain('placeholder.png')
      expect(builtinActions(site, added)).toEqual([])
      undoLastCommand(site)
      expect(track.children).toHaveLength(count)
      redoCommand(site)
      expect(track.children!.at(-1)!.id).toBe(added.id)
    }
    expect(track.children![3].inputs).not.toBe(track.children![4].inputs)
  })

  it('undoes and restores a popup with only its backdrop hidden in the tree', () => {
    const site = build.site.value
    const id = addBuiltinComponent(site, { id: popup.id })!
    const [open, dialog] = site.context.components[id].children!
    const contentId = dialog.children![0].id
    expect(site.editor?.componentsHidden[dialog.id]).toBe(true)

    undoLastCommand(site)
    expect(site.context.components[id]).toBeUndefined()
    redoCommand(site)
    expect(site.context.components[open.id].events?.click.behaviors[0].args?.id).toBe(
      dialog.id,
    )
    expect(site.editor?.componentsHidden[dialog.id]).toBe(true)
    expect(site.editor?.componentsHidden[contentId]).toBeUndefined()
  })

  it('does not paste a custom instance inside its definition', () => {
    const site = build.site.value
    const root = site.pages[site.defaults.homePage].root
    build.addComponent({ parentId: root.id, content: '' })
    const definition = build.getSelectedComponent()
    build.convertToCustomComponent(definition)
    const instance = build.getSelectedComponent()
    enterComponentEdit(site, definition.id)
    const depth = site.history.back.length

    build.pasteComponent(instance.id, definition)

    expect(definition.children).toBeUndefined()
    expect(site.history.back).toHaveLength(depth)
  })
})
