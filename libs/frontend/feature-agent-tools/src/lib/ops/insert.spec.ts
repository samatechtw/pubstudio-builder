// @vitest-environment happy-dom
import { applyCommand } from '@pubstudio/frontend/data-access-command'
import { computeEvents, useRender } from '@pubstudio/frontend/feature-render'
import { lightboxGallery, popup } from '@pubstudio/frontend/util-builtin'
import { createApp, nextTick, shallowRef } from 'vue'
import { commandSequence } from '../op/define-op'
import { examplePageRoute } from '../op/op-helpers'
import { makeReactiveTestSite, makeTestSite, testOpCtx } from '../op/test-site'
import { insertBuiltinOp, insertHtmlOp } from './insert'

it('preserves inline styles, attributes and mixed text as editable children', () => {
  const site = makeTestSite()
  const root = site.pages[examplePageRoute(site)].root
  const html = '<div style="color:${accent}">See <a href="/a">A &amp; B</a></div>'
  for (const command of commandSequence(
    insertHtmlOp.resolve(testOpCtx(site), { html, parentId: root.id }),
  ))
    applyCommand(site, command)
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
  ))
    applyCommand(site, command)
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
    if (dismiss === 'cancel') modal.dispatchEvent(new Event('cancel'))
    else if (dismiss === 'button') modal.querySelector('button')!.click()
    else modal.click()
    await nextTick()
    expect(dialog()).toBeNull()
    expect(modal.open).toBe(false)
    expect(opener.isConnected).toBe(true)
  }
})
