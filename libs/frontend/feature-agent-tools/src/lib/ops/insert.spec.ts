// @vitest-environment happy-dom
import { applyCommand } from '@pubstudio/frontend/data-access-command'
import {
  computeEvents,
  createStaticSiteApp,
  useRender,
} from '@pubstudio/frontend/feature-render'
import { imageCarousel, lightboxGallery, popup } from '@pubstudio/frontend/util-builtin'
import { Tag } from '@pubstudio/shared/type-site'
import { createApp, createSSRApp, nextTick, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { commandSequence } from '../op/define-op'
import { examplePageRoute } from '../op/op-helpers'
import { makeReactiveTestSite, makeTestSite, testOpCtx } from '../op/test-site'
import { addComponentOp } from './component'
import { insertBuiltinOp, insertHtmlOp } from './insert'

it('preserves inline styles, attributes and mixed text as editable children', () => {
  const site = makeTestSite()
  const root = site.pages[examplePageRoute(site)].root
  const html = '<div style="color:${accent}">See <a href="/a">A &amp; B</a></div>'
  for (const command of commandSequence(
    insertHtmlOp.resolve(testOpCtx(site), { html, parentId: root.id }),
  )) {
    applyCommand(site, command)
  }
  const added = root.children?.at(-1)
  expect(added?.style.custom?.['breakpoint-1']?.default?.color).toBe('${accent}')
  expect(added?.children?.[0].content).toBe('See ')
  expect(added?.children?.[1].inputs?.href.is).toBe('/a')
  expect(added?.children?.[1].content).toBe('A &amp; B')
})

it.each([
  '<script>alert(1)</script>',
  '<a onclick="x()">X</a>',
  '<span style="unknown:1"></span>',
  '<a href="javascript:alert(1)">X</a>',
])('rejects unsupported descendants before insertion: %s', (child) => {
  const site = makeTestSite()
  const parentId = site.pages[examplePageRoute(site)].root.id
  expect(() =>
    insertHtmlOp.resolve(testOpCtx(site), {
      parentId,
      html: '<div><p>ok</p>' + child + '</div>',
    }),
  ).toThrow()
})

it('wires gallery controls to the newly allocated lightbox', () => {
  const site = makeTestSite()
  const root = site.pages[examplePageRoute(site)].root
  for (const command of commandSequence(
    insertBuiltinOp.resolve(testOpCtx(site), {
      parentId: root.id,
      sourceId: lightboxGallery.id,
    }),
  )) {
    applyCommand(site, command)
  }
  const [lightbox, grid] = root.children?.at(-1)?.children ?? []
  const image = lightbox.children![0].children![1].children![1]
  const click = new MouseEvent('click', { cancelable: true })
  computeEvents(site, image).native.onClick(click)
  expect(click.defaultPrevented).toBe(true)
  expect(lightbox.id).toBeTruthy()
  expect(grid.children?.[0].events?.click?.behaviors[0].args?.lightboxId).toBe(
    lightbox.id,
  )
})

const mountPage = (site: ReturnType<typeof makeReactiveTestSite>) => {
  const page = site.pages[examplePageRoute(site)]
  const { PageContent } = useRender({
    site: shallowRef(site),
    activePage: shallowRef(page),
    renderMode: 'preview',
    notFoundComponent: () => '',
  })
  const container = document.body.appendChild(document.createElement('div'))
  const app = createApp(PageContent)
  app.mount(container)
  onTestFinished(() => {
    app.unmount()
    container.remove()
  })
  return container
}

it('opens each popup independently and dismisses it without remounting the opener', async () => {
  const site = makeReactiveTestSite()
  const page = site.pages[examplePageRoute(site)]
  for (let i = 0; i < 2; i++) {
    const input = { parentId: page.root.id, sourceId: popup.id }
    for (const command of commandSequence(
      insertBuiltinOp.resolve(testOpCtx(site), input),
    )) {
      applyCommand(site, command)
    }
  }
  const container = mountPage(site)
  const buttons = container.querySelectorAll<HTMLButtonElement>(
    '[aria-haspopup="dialog"]',
  )
  const dialog = () => container.querySelector('dialog')
  expect(buttons).toHaveLength(2)
  expect(dialog()).toBeNull()
  for (const [index, dismiss] of ['button', 'backdrop', 'cancel'].entries()) {
    const opener = buttons[index % 2]
    opener.click()
    await nextTick()
    const modal = dialog()!
    expect(modal.open).toBe(true)
    expect(modal.parentElement).toBe(opener.parentElement)
    expect(modal.getAttribute('role')).toBe('dialog')
    const title = modal.querySelector('h2')!
    expect(modal.getAttribute('aria-labelledby')).toBe(title.id)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    expect(title.dispatchEvent(click)).toBe(true)
    await nextTick()
    expect(dialog()).toBe(modal)
    if (dismiss === 'cancel') {
      modal.dispatchEvent(new Event('cancel'))
    } else if (dismiss === 'button') {
      modal.querySelector('button')!.click()
    } else {
      modal.click()
    }
    await nextTick()
    expect(dialog()).toBeNull()
    expect(modal.open).toBe(false)
    expect(opener.isConnected).toBe(true)
  }
})

const setupCarousel = () => {
  vi.useFakeTimers()
  const site = makeReactiveTestSite()
  const root = site.pages[examplePageRoute(site)].root
  const ctx = testOpCtx(site)
  for (const command of commandSequence(
    insertBuiltinOp.resolve(ctx, { parentId: root.id, sourceId: imageCarousel.id }),
  )) {
    applyCommand(site, command)
  }
  const carousel = root.children!.at(-1)!
  const track = carousel.children![0]
  const animate = vi.fn()
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  vi.spyOn(window, 'matchMedia').mockReturnValue(media)
  onTestFinished(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })
  const mount = () => {
    const container = mountPage(site)
    const element = container.querySelector<HTMLElement>('#' + carousel.id)!
    const slides = Array.from(
      element.querySelector<HTMLElement>('[data-ps-part="carousel-track"]')!.children,
    ) as HTMLElement[]
    for (const slide of slides) {
      slide.animate = animate
    }
    const [previous, next] = element.querySelectorAll('button')
    const active = () => slides.filter((slide) => !slide.inert)
    return { element, slides, previous, next, active }
  }
  return { site, ctx, carousel, track, mount, animate, media }
}

it('cycles through track children including copied images and text', () => {
  const { site, ctx, track, mount, animate, carousel } = setupCarousel()
  expect(track.children).toHaveLength(3)
  for (const input of [
    { sourceId: track.children![0].id },
    { tag: Tag.Div, content: 'Last' },
  ]) {
    for (const command of commandSequence(
      addComponentOp.resolve(ctx, { parentId: track.id, ...input }),
    )) {
      applyCommand(site, command)
    }
  }
  const { slides, active, previous, next } = mount()
  expect(slides).toHaveLength(5)
  expect(active()).toEqual([slides[0]])
  previous
    .querySelector('svg path')!
    .dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(active()[0].textContent).toBe('Last')
  expect(animate.mock.calls[1][0].translate).toEqual(['-100%', '0%'])
  previous.click()
  expect(active()).toEqual([slides[3]])
  carousel.inputs!.transition.is = 'fade'
  next
    .querySelector('svg path')!
    .dispatchEvent(new MouseEvent('click', { bubbles: true }))
  next.click()
  expect(active()).toEqual([slides[0]])
  expect(animate.mock.lastCall![0].opacity).toEqual([0, 1])
})

it('updates the periodic delay and pauses on hover or reduced motion', async () => {
  const { carousel, mount, media, animate } = setupCarousel()
  const { slides, active, element, next } = mount()
  vi.advanceTimersByTime(4999)
  expect(active()).toEqual([slides[0]])
  vi.advanceTimersByTime(1)
  expect(active()).toEqual([slides[1]])
  const hover = vi.spyOn(element, 'matches').mockReturnValue(true)
  vi.advanceTimersByTime(5000)
  expect(active()).toEqual([slides[1]])
  hover.mockRestore()
  carousel.inputs!.autoplayMs.is = 1000
  await nextTick()
  vi.advanceTimersByTime(1000)
  expect(active()).toEqual([slides[2]])
  vi.spyOn(media, 'matches', 'get').mockReturnValue(true)
  animate.mockClear()
  vi.advanceTimersByTime(1000)
  expect(active()).toEqual([slides[2]])
  next.click()
  expect(active()).toEqual([slides[0]])
  expect(animate).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  carousel.inputs!.autoplayMs.is = 0
  await nextTick()
  vi.advanceTimersByTime(5000)
  expect(active()).toEqual([slides[0]])
})

it('hydrates independent copies of a published carousel', async () => {
  const { site, ctx, carousel, media } = setupCarousel()
  const page = site.pages[examplePageRoute(site)]
  page.public = true
  site.context.theme.fonts = {}
  for (const command of commandSequence(
    addComponentOp.resolve(ctx, { parentId: page.root.id, sourceId: carousel.id }),
  )) {
    applyCommand(site, command)
  }
  vi.spyOn(media, 'matches', 'get').mockReturnValue(true)
  const { App } = createStaticSiteApp(shallowRef(site), shallowRef(page))
  const container = document.body.appendChild(document.createElement('div'))
  const app = createSSRApp(App)
  container.innerHTML = await renderToString(createSSRApp(App))
  const tracks = container.querySelectorAll<HTMLElement>(
    '[data-ps-part="carousel-track"]',
  )
  expect(tracks).toHaveLength(2)
  expect(container.innerHTML).toMatch(/grid-template-columns:\s*100%/)
  app.mount(container)
  onTestFinished(() => {
    app.unmount()
    container.remove()
  })
  tracks[1].parentElement!.querySelector('button')!.click()
  expect(tracks[0].firstElementChild).toHaveProperty('inert', false)
  expect(tracks[1].firstElementChild).toHaveProperty('inert', true)
  expect(tracks[1].lastElementChild).toHaveProperty('inert', false)
})
