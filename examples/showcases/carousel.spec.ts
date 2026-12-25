// @vitest-environment happy-dom
import { replaceNamespace } from '@pubstudio/frontend/feature-copy-paste'
import { createStaticSiteApp } from '@pubstudio/frontend/feature-render'
import { carouselBehaviorId, carouselControlStyleId } from '@pubstudio/frontend/util-ids'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { createSSRApp, nextTick, shallowRef } from 'vue'
import { generateSite } from '../../apps/ssg/src/index'
import { carouselShowcase } from './carousel'

it('keeps builtin references when importing into another site', () => {
  const site = deserializeSite(JSON.stringify(carouselShowcase()))!
  const { context } = replaceNamespace(site, 'scratch')
  expect(context.styles[carouselControlStyleId]).toBeDefined()
  expect(context.behaviors[carouselBehaviorId]).toBeDefined()
})

it('hydrates the exported showcase and navigates a dots-only carousel independently', async () => {
  const showcase = carouselShowcase()
  const site = deserializeSite(JSON.stringify(showcase))!
  const page = site.pages[site.defaults.homePage]
  const { pages } = await generateSite(showcase)
  const html = pages.find((p) => p.route === page.route)!.body
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = new DOMParser()
    .parseFromString(html, 'text/html')
    .getElementById('app')!.innerHTML
  const tracks = container.querySelectorAll('[data-ps-part="carousel-track"]')
  expect(Array.from(tracks, (t) => t.childElementCount)).toEqual([
    5, 3, 2, 3, 4, 4, 4, 4, 3, 3,
  ])
  const { App } = createStaticSiteApp(shallowRef(site), shallowRef(page))
  const app = createSSRApp(App)
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  vi.spyOn(media, 'matches', 'get').mockReturnValue(true)
  vi.spyOn(window, 'matchMedia').mockReturnValue(media)
  onTestFinished(() => {
    app.unmount()
    container.remove()
    vi.restoreAllMocks()
  })
  app.mount(container)
  const dots =
    tracks[1].parentElement!.querySelectorAll<HTMLButtonElement>('[data-slide]')
  expect(dots).toHaveLength(3)
  dots[2].click()
  await nextTick()
  expect(tracks[1].lastElementChild).toHaveProperty('inert', false)
  expect(tracks[1].firstElementChild).toHaveProperty('inert', true)
  expect(tracks[0].firstElementChild).toHaveProperty('inert', false)
})
