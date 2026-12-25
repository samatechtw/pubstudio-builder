import { redoCommand, undoLastCommand } from '@pubstudio/frontend/data-access-command'
import { reconcileNavMenu } from '@pubstudio/frontend/feature-builtin-editor'
import { initializeSiteStore } from '@pubstudio/frontend/feature-site-store-init'
import { header, navEntries, navList, navMenu } from '@pubstudio/frontend/util-builtin'
import { useBuild } from '../use-build'
import { addBuiltinComponent } from './add-builtin-component'
import { navActions, validNavUrl } from './nav-menu'

const setup = async () => {
  const build = useBuild()
  await initializeSiteStore({ siteId: undefined })
  const site = build.site.value
  const root = site.pages[site.defaults.homePage].root
  const add = (id: string) =>
    site.context.components[addBuiltinComponent(site, { id, parentId: root.id })!]
  const menu = add(navMenu.id)
  const actions = navActions(site, menu)
  const list = navList(menu)!
  const blog = { name: 'Blog', route: '/blog', public: true, head: {} }
  build.addPage(blog)
  return { build, site, add, menu, actions, list, blog }
}

it('syncs only chosen pages by root ID, retaining nested links and custom labels', async () => {
  const { build, site, add, menu, actions, list, blog } = await setup()
  const other = add(header.id).children![1]
  const second = navActions(site, other)
  const secondList = navList(other)!
  expect(list.children).toHaveLength(1)
  expect(secondList.children).toHaveLength(1)
  actions.save(list, 'dropdown', 'News', '')
  const nested = navList(list.children![1])!
  actions.save(nested, blog.route, '', '')
  second.save(secondList, blog.route, 'Stories', '')
  second.configure('data-ps-open', 'click')
  expect(menu.inputs?.['data-ps-open'].is).toBe('hover')
  const link = nested.children![0]
  const custom = secondList.children![1]
  const next = { ...blog, name: 'News & views', route: '/news' }
  build.editPage(blog, next)
  expect(link.content).toBe('News &amp; views')
  expect(link.inputs?.href.is).toBe('/news')
  expect(custom.content).toBe('Stories')
  expect(custom.inputs?.href.is).toBe('/news')
  expect(reconcileNavMenu(site, menu)).toEqual([])
  undoLastCommand(site)
  expect(link.content).toBe('Blog')
  expect(custom.inputs?.href.is).toBe('/blog')
  redoCommand(site)
  expect(custom.inputs?.href.is).toBe('/news')
  build.removePage('/news')
  expect(nested.children).toBeUndefined()
  expect(secondList.children).toHaveLength(1)
  undoLastCommand(site)
  expect(nested.children?.[0].id).toBe(link.id)
  expect(secondList.children![1].content).toBe('Stories')
  redoCommand(site)
  expect(secondList.children).toHaveLength(1)
})

it('moves and detaches a page link in one step without replacing its component', async () => {
  const { build, site, menu, actions, list, blog } = await setup()
  actions.save(list, blog.route, '', '')
  const item = list.children![1]
  actions.reorder(item, -1)
  expect(list.children![0].id).toBe(item.id)
  actions.save(list, 'dropdown', 'Company', '')
  const panel = navList(list.children![2])!
  actions.save(panel, 'url', 'Our <blog>', 'https://example.org', item)
  expect(navEntries(menu).at(-1)?.depth).toBe(1)
  expect(item.inputs?.pageId).toBeUndefined()
  expect(item.content).toBe('Our &lt;blog&gt;')
  undoLastCommand(site)
  expect(list.children![0].id).toBe(item.id)
  expect(item.inputs?.href.is).toBe('/blog')
  redoCommand(site)
  build.removePage(blog.route)
  expect(panel.children![0].inputs?.href.is).toBe('https://example.org')
  expect(validNavUrl('javascript:alert(1)')).toBe(false)
  expect(validNavUrl('#footer')).toBe(true)
})

it('keeps copied pages independent and preserves the chosen links when Home changes', async () => {
  const { build, site, actions, list, menu, blog } = await setup()
  const home = site.defaults.homePage
  actions.save(list, blog.route, '', '')
  build.addPage({ ...blog, name: 'Copy', route: '/copy' }, home)
  const copy = site.pages['/copy'].root.children![0]
  const copiedList = navList(copy)!
  const copiedActions = navActions(site, copy)
  copiedActions.configure('data-ps-mobile', 'inline')
  copiedActions.remove(copiedList.children![1])
  build.setHomePage(blog.route)
  expect(copiedList.children?.map((item) => item.inputs?.href.is)).toEqual([home])
  expect(menu.inputs?.['data-ps-mobile'].is).toBe('menu')
  expect(list.children?.map((item) => item.inputs?.href.is)).toEqual([home, blog.route])
})
