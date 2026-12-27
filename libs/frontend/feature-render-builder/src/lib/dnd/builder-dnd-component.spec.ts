// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from 'vue'
import { youtube } from '@pubstudio/frontend/util-builtin'
import { makeAddBuiltinComponentData } from '@pubstudio/frontend/util-command-data'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { renderComponent } from '../render-builder'

vi.mock('../../components/ProseMirrorEditor', () => ({ ProseMirrorEditor: {} }))
vi.mock('@pubstudio/frontend/feature-build-overlay', () => ({
  setBuildOverlays: vi.fn(),
}))

it('keeps the YouTube wrapper selectable and inserts new components beside it', async () => {
  const site = deserializeSite(JSON.stringify(mockSerializedSite))!
  const root = site.pages['/home'].root
  const player = reactive({ ...structuredClone(youtube), parent: root })
  root.children = [player]
  const data = makeAddBuiltinComponentData(youtube.id, player, player.id)
  expect(data).toMatchObject({ parentId: root.id, parentIndex: 1, tag: youtube.tag })

  const container = document.createElement('div')
  const app = createApp({ render: () => h('main', [renderComponent(site, player, 0)]) })
  app.mount(container)
  onTestFinished(() => app.unmount())
  const wrapper = container.querySelector<HTMLElement>('#' + player.id)!
  expect(wrapper.textContent).toBe('YouTube')
  player.inputs!.url.is = 'https://youtu.be/aB0_12-xYZ9'
  await nextTick()
  const frame = wrapper.querySelector('iframe')!
  expect(frame.style.pointerEvents).toBe('none')
  expect(frame.tabIndex).toBe(-1)
  player.inputs!.thumbnail.is = '/cover.jpg'
  await nextTick()
  const button = wrapper.querySelector('button')!
  expect(button.disabled).toBe(true)
  expect(button.style.pointerEvents).toBe('none')
})
