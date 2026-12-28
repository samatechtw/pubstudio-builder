// @vitest-environment happy-dom
import { imageCarousel } from '@pubstudio/frontend/util-builtin'
import { RenderMode } from '@pubstudio/frontend/util-render'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { ComponentArgPrimitive } from '@pubstudio/shared/type-site'
import { VNode } from 'vue'
import { computePropsContent } from './render-builder'

vi.mock('../components/ProseMirrorEditor', () => ({ ProseMirrorEditor: {} }))
vi.mock('./dnd/builder-dnd-component', () => ({ BuilderDndComponent: {} }))

it('exposes all slides on the canvas without changing the published track', () => {
  const site = deserializeSite(JSON.stringify(mockSerializedSite))!
  const track = imageCarousel.children![0]
  const { props, content } = computePropsContent(site, track, RenderMode.Build)
  expect(content).toHaveLength(3)
  expect(props.style).toMatchObject({ 'grid-template-columns': 'none' })
})

it('shows resolved text on the canvas and edits the original tokens', () => {
  const site = deserializeSite(JSON.stringify(mockSerializedSite))!
  const child = site.pages['/home'].root.children![0]
  child.content = '<em>${hello} ${label}</em>'
  child.inputs = {
    label: { name: 'label', type: ComponentArgPrimitive.String, is: '<b>' },
  }
  site.context.i18n.fr = { hello: 'Salut' }
  site.editor!.editorI18n = 'fr'
  const node = () =>
    computePropsContent(site, child, RenderMode.Build).content![0] as VNode
  expect(node().props?.innerHTML).toBe('<em>Salut &lt;b&gt;</em>')
  site.editor!.selectedComponent = child
  expect(node().props?.component.content).toBe('<em>${hello} ${label}</em>')
})
