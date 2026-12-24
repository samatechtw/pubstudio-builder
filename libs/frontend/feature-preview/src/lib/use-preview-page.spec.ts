// @vitest-environment happy-dom
import { createSite } from '@pubstudio/frontend/data-access-command'
import {
  setLocalContentUpdatedAt,
  store,
} from '@pubstudio/frontend/data-access-web-store'
import { site } from '@pubstudio/frontend/feature-site-source'
import { useLocalStore } from '@pubstudio/frontend/feature-site-store-init'
import { storeSite } from '@pubstudio/frontend/util-site-store'
import { usePreviewPage } from './use-preview-page'

vi.mock('@pubstudio/frontend/util-config', () => ({ builderConfig: {} }))
vi.mock('./provide-vue-preview', () => ({ provideVuePreview: vi.fn() }))

it.each([undefined, 'scratch'])(
  'keeps scratch preview state for siteId %s until content changes',
  async (siteId) => {
    vi.useFakeTimers()
    const preview = usePreviewPage(siteId)
    onTestFinished(() => {
      preview.previewUnmounted()
      vi.useRealTimers()
    })
    setLocalContentUpdatedAt('hosted', Date.now())
    store.scratchSite.setSite(storeSite(createSite('scratch')))
    await preview.previewMounted()
    const original = site.value
    const key = store.scratchSite.__metadata.name
    const update = () => window.dispatchEvent(new StorageEvent('storage', { key }))
    await vi.advanceTimersByTimeAsync(6000)
    await preview.checkOutdated()
    expect(site.value).toBe(original)

    const data = JSON.parse(localStorage.getItem(key)!)
    data.state.editor = null
    localStorage.setItem(key, JSON.stringify(data))
    update()
    expect(site.value).toBe(original)

    const pages = JSON.parse(data.state.pages)
    pages[original.defaults.homePage].name = 'Changed in builder'
    data.state.pages = JSON.stringify(pages)
    localStorage.setItem(key, JSON.stringify(data))
    update()
    expect(site.value.pages[original.defaults.homePage].name).toBe('Changed in builder')

    preview.previewUnmounted()
    data.state.pages = storeSite(original).pages
    localStorage.setItem(key, JSON.stringify(data))
    update()
    expect(site.value.pages[original.defaults.homePage].name).toBe('Changed in builder')
  },
)

it('keeps the scratch content timestamp when saving only editor changes', async () => {
  const local = useLocalStore('scratchSite')
  const draft = createSite('scratch')
  draft.pages[draft.defaults.homePage].name = 'New title'
  await local.save(draft)
  const saved = store.scratchSite.getSite.value.content_updated_at
  expect(saved).toBeDefined()
  draft.editor!.builderWidth = 900
  await local.save(draft)
  expect(store.scratchSite.getSite.value.content_updated_at).toBe(saved)
})
