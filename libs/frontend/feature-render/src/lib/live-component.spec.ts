// @vitest-environment happy-dom
import { youtube } from '@pubstudio/frontend/util-builtin'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { ComponentArgPrimitive, ISite } from '@pubstudio/shared/type-site'
import { createApp, nextTick, ref, Ref } from 'vue'
import { useRender } from './use-render'

const setupPage = (renderMode: 'release' | 'preview' = 'release') => {
  const site = ref(
    deserializeSite(JSON.stringify(mockSerializedSite)) as ISite,
  ) as Ref<ISite>
  const activePage = ref(site.value.pages[site.value.defaults.homePage])
  activePage.value.public = true
  const root = activePage.value.root
  const child = root.children![0]
  root.children!.push({ ...child, id: 'sibling' })
  const { PageContent } = useRender({
    site,
    activePage,
    renderMode,
    notFoundComponent: () => 'Not found',
  })
  const container = document.createElement('div')
  const app = createApp(PageContent)
  onTestFinished(() => app.unmount())
  return {
    site: site.value,
    child,
    root,
    activePage,
    container,
    mount: () => app.mount(container),
  }
}

it('keeps sibling DOM nodes when a component hides', async () => {
  const { child, container, mount } = setupPage()
  mount()
  const sibling = container.querySelector('#sibling')
  expect(sibling).toBeTruthy()
  child.state = { hide: true }
  await nextTick()
  expect(container.querySelector('#' + child.id)).toBeNull()
  expect(container.querySelector('#sibling')).toBe(sibling)
})

it('refreshes listeners without firing appear again and stops them while hidden', async () => {
  vi.useFakeTimers()
  onTestFinished(() => {
    vi.useRealTimers()
  })
  const { site, child, root, mount } = setupPage()
  const appear = vi.fn()
  const tick = vi.fn()
  const key = vi.fn()
  const scroll = vi.fn()
  for (const [id, builtin] of Object.entries({ appear, tick, key, scroll })) {
    site.context.behaviors[id] = { id, name: id, builtin }
  }
  child.events = {
    appear: { name: 'appear', behaviors: [{ behaviorId: 'appear' }] },
    periodic: {
      name: 'periodic',
      behaviors: [{ behaviorId: 'tick' }],
      eventParams: { interval: { type: ComponentArgPrimitive.Number, value: '100' } },
    },
    keydown: { name: 'keydown', behaviors: [{ behaviorId: 'key' }] },
    scroll: { name: 'scroll', behaviors: [{ behaviorId: 'scroll' }] },
  }
  const dispatch = () => {
    document.dispatchEvent(new KeyboardEvent('keydown'))
    document.dispatchEvent(new Event('scroll'))
  }
  mount()
  vi.advanceTimersByTime(50)
  root.state = { updated: true }
  root.children!.reverse()
  await nextTick()
  vi.advanceTimersByTime(50)
  dispatch()
  expect(tick).toHaveBeenCalledOnce()
  expect(key).toHaveBeenCalledOnce()
  expect(scroll).toHaveBeenCalledOnce()

  child.events.periodic.eventParams!.interval.value = '20'
  delete child.events.keydown
  await nextTick()
  vi.advanceTimersByTime(40)
  dispatch()
  expect(tick).toHaveBeenCalledTimes(3)
  expect(key).toHaveBeenCalledOnce()
  expect(scroll).toHaveBeenCalledTimes(2)
  expect(appear).toHaveBeenCalledOnce()

  child.state = { hide: true }
  await nextTick()
  dispatch()
  vi.advanceTimersByTime(200)
  expect(tick).toHaveBeenCalledTimes(3)
  expect(scroll).toHaveBeenCalledTimes(2)
  child.state.hide = false
  await nextTick()
  expect(appear).toHaveBeenCalledTimes(2)
})

it('cleans up the old page before registering the new page', async () => {
  const { site, root, activePage, mount } = setupPage()
  const key = vi.fn()
  site.context.behaviors.key = { id: 'key', name: 'key', builtin: key }
  root.events = { keyup: { name: 'keyup', behaviors: [{ behaviorId: 'key' }] } }
  mount()
  activePage.value = {
    ...activePage.value,
    route: '/next',
    root: { ...root, id: 'next', children: [] },
  }
  await nextTick()
  document.dispatchEvent(new KeyboardEvent('keyup'))
  expect(key).toHaveBeenCalledOnce()
  expect(key.mock.calls[0][1].component.id).toBe('next')
})

it('allows private pages only in preview', () => {
  for (const mode of ['preview', 'release'] as const) {
    const { activePage, container, mount } = setupPage(mode)
    activePage.value.public = false
    mount()
    expect(!!container.querySelector('#sibling')).toBe(mode === 'preview')
  }
})

it('loads the preview player on click and resets when the video changes', async () => {
  const { child, container, mount } = setupPage('preview')
  Object.assign(child, structuredClone(youtube), { content: undefined })
  const inputs = child.inputs!
  inputs.videoId.is = 'aB0_12-xYZ9'
  inputs.thumbnail.is = '/cover.jpg'
  mount()
  expect(container.querySelector('iframe')).toBeNull()
  const playButton = () =>
    container.querySelector<HTMLButtonElement>('button[aria-label="Play YouTube video"]')!
  expect(playButton().querySelector('img')?.getAttribute('src')).toBe('/cover.jpg')
  playButton().click()
  await nextTick()
  expect(container.querySelector('iframe')?.src).toBe(
    'https://www.youtube-nocookie.com/embed/aB0_12-xYZ9?autoplay=1',
  )
  inputs.thumbnail.is = ''
  await nextTick()
  expect(container.querySelector('iframe')?.getAttribute('loading')).toBe('lazy')
  inputs.thumbnail.is = '/cover.jpg'
  await nextTick()
  playButton().click()
  await nextTick()
  inputs.videoId.is = '12345678901'
  await nextTick()
  expect(container.querySelector('iframe')).toBeNull()
})

it('renders reusable inputs as text independently in each preview instance', async () => {
  const { site, root, child, container, mount } = setupPage('preview')
  const label = { name: 'label', type: ComponentArgPrimitive.String, is: 'first' }
  const source = {
    ...child,
    id: 'source',
    content: '<strong title="> ${label}">${label} &amp; ${label}</strong> ${missing}',
    inputs: { label },
  }
  site.context.components.source = source
  const sibling = root.children![1]
  child.customSourceId = sibling.customSourceId = source.id
  child.inputs = { label: { ...label, is: '<img src=x> & "test"' } }
  sibling.inputs = { label: { ...label, is: 'second' } }
  mount()

  const first = container.querySelector('#' + child.id)!
  expect(first.hasAttribute('label')).toBe(false)
  expect(first.querySelector('img')).toBeNull()
  expect(first.querySelector('strong')?.title).toBe('> ${label}')
  expect(first.textContent).toBe('<img src=x> & "test" & <img src=x> & "test" ${missing}')
  expect(container.querySelector('#sibling')?.textContent).toBe(
    'second & second ${missing}',
  )
  delete child.inputs.label
  await nextTick()
  expect(first.textContent).toBe('first & first ${missing}')
})
