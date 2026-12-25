// @vitest-environment happy-dom
import { imageCarousel } from '@pubstudio/frontend/util-builtin'
import { RenderMode } from '@pubstudio/frontend/util-render'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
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
