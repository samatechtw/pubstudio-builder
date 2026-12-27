// @vitest-environment happy-dom
import { Tag } from '@pubstudio/shared/type-site'
import { moveAbsoluteComponent, moveComponent } from '@pubstudio/frontend/feature-build'
import { activeBreakpoint, site } from '@pubstudio/frontend/feature-site-source'
import { builderContext } from '@pubstudio/frontend/util-builder'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { dragSource, useDragDrop } from './use-drag-drop'

vi.mock('@pubstudio/frontend/feature-build', () => ({
  moveAbsoluteComponent: vi.fn(),
  moveComponent: vi.fn(),
}))
vi.mock('@pubstudio/frontend/feature-build-overlay', () => ({
  setBuildOverlays: vi.fn(),
}))

const startDrag = (position: string) => {
  site.value = deserializeSite(JSON.stringify(mockSerializedSite))!
  const parent = site.value.pages['/home'].root
  const source = parent.children![0]
  source.style.custom[activeBreakpoint.value.id].default = { position }
  const sibling = { ...source, id: 'sibling' }
  site.value.context.components[sibling.id] = sibling
  const el = document.createElement('div')
  el.id = source.id
  document.body.append(el)
  const target = useDragDrop({
    site: site.value,
    componentId: sibling.id,
    getParentId: () => parent.id,
    getComponentIndex: () => 1,
  })
  target.elementRef.value = document.createElement('div')
  target.elementRef.value.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100)
  dragSource.value = {
    componentId: source.id,
    parentId: parent.id,
    index: 0,
    clickOffset: { x: 10, y: 20 },
  }
  const dataTransfer = new DataTransfer()
  dataTransfer.setData('text/component-id', source.id)
  const event = (shiftKey: boolean) =>
    Object.assign(new MouseEvent('dragover', { shiftKey, clientX: 50, clientY: 50 }), {
      dataTransfer,
    })
  return { target, source, el, event }
}

afterEach(() => {
  vi.clearAllMocks()
  document.body.replaceChildren()
  builderContext.buildDndState.value = undefined
  dragSource.value = undefined
})

it('clears drop indicators and measures from the absolute source with Shift', () => {
  const { target, source, el, event } = startDrag('absolute')
  target.dragover(event(false))
  expect(builderContext.buildDndState.value?.hoverSelf).toBe(true)
  target.dragover(event(true))
  expect(builderContext.buildDndState.value).toBeUndefined()
  expect(target.dndState.value).toMatchObject({ hovering: false, hoverSelf: false })
  target.drop(event(true))
  expect(moveAbsoluteComponent).toHaveBeenCalledWith(site.value, el, source, 40, 30)
  expect(moveComponent).not.toHaveBeenCalled()
})

it.each([
  ['absolute', false],
  ['relative', true],
] as const)('allows normal drops for position %s with Shift %s', (position, shift) => {
  const { target, event } = startDrag(position)
  target.dragover(event(true))
  expect(target.dndState.value?.hoverSelf).toBe(position !== 'absolute')
  target.dragover(event(shift))
  expect(target.dndState.value?.hoverSelf).toBe(true)
  target.drop(event(shift))
  expect(moveComponent).toHaveBeenCalledOnce()
})

it('does not drop children into a YouTube player', () => {
  const { target, event } = startDrag('relative')
  site.value.context.components.sibling.tag = Tag.YouTube
  target.dragover(event(false))
  expect(target.dndState.value?.hoverSelf).toBeFalsy()
  target.drop(event(false))
  expect(moveComponent).not.toHaveBeenCalled()
})
