// @vitest-environment happy-dom
import { applyCommand } from '@pubstudio/frontend/data-access-command'
import { lightboxGallery } from '@pubstudio/frontend/util-builtin'
import { commandSequence } from '../op/define-op'
import { examplePageRoute } from '../op/op-helpers'
import { makeTestSite, testOpCtx } from '../op/test-site'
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
  expect(lightbox.id).toBeTruthy()
  expect(grid.children?.[0].events?.click?.behaviors[0].args?.lightboxId).toBe(
    lightbox.id,
  )
})
