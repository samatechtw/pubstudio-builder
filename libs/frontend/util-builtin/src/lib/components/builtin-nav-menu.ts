import {
  navDisclosureId,
  navMenuChangeBehaviorId,
  navMenuId,
  navMenuItemId,
  navMenuItemStyleId,
  navMenuStyleId,
  tempChildId,
} from '@pubstudio/frontend/util-ids'
import {
  EditorEventName,
  IBehavior,
  IComponent,
  IPage,
  IStyle,
  Tag,
} from '@pubstudio/shared/type-site'
import navCode from '../behaviors/nav.behavior'
import type { IBuiltinPart } from '../builtin-parts'
import { defaultStyle, makeInput } from './helpers'

export const navMenuStyle: IStyle = {
  id: navMenuStyleId,
  name: 'NavMenuStyle',
  breakpoints: defaultStyle({
    position: 'relative',
    display: 'flex',
    'align-items': 'center',
    'min-height': '48px',
    'font-size': '16px',
    color: '${color-text}',
  }),
}

export const navMenuItemStyle: IStyle = {
  id: navMenuItemStyleId,
  name: 'NavMenuItemStyle',
  breakpoints: defaultStyle({
    padding: '10px 14px',
    cursor: 'pointer',
    color: 'inherit',
    'text-decoration': 'none',
    'border-radius': '6px',
  }),
}

export const navDisclosure: IBehavior = {
  id: navDisclosureId,
  name: 'Navigation dropdowns',
  code: navCode,
}

// Keep layout rules scoped to the builtin. The canvas shows the editable links.
export const navMenuCss = `
[data-ps-part="nav-dropdown"] > button::after { content: ' ▾'; }
[data-ps-part="nav-panel"] { display: none; max-width: 94vw; overflow-wrap: anywhere; }
[data-ps-part="nav-dropdown"] > [aria-expanded="true"] + [data-ps-part="nav-panel"] { display: flex; }
[data-ps-part="nav-panel"] [data-ps-part="nav-panel"] { position: static; box-shadow: none; padding: 0 0 0 12px; }
[data-ps-part="nav"] > [data-ps-part="nav-toggle"] { display: none; }
[data-ps-part="nav"] :is(a,button):is(:hover,:focus-visible) { background-color: rgba(120,130,150,.14); }
[data-ps-layout="vertical"] > [data-ps-part="nav-list"] { flex-direction: column; align-items: stretch; }
@media (max-width: 760px) {
  [data-ps-mobile="menu"] > [data-ps-part="nav-toggle"] { display: block; font-size: 22px; min-height: 44px; }
  [data-ps-mobile="menu"] > [data-ps-part="nav-list"] {
    position: absolute; top: 100%; left: 0; z-index: 100;
    flex-direction: column; align-items: stretch; overflow: auto; max-height: 75vh;
    min-width: min(220px, 90vw); max-width: 94vw; overflow-wrap: anywhere; padding: 8px; background: white; color: #1e293b;
    box-shadow: 0 6px 24px #0002; border-radius: 8px;
  }
  [data-ps-mobile="menu"] > [aria-expanded="false"] + [data-ps-part="nav-list"] { display: none; }
  [data-ps-mobile="menu"] [data-ps-part="nav-panel"] { position: static; box-shadow: none; padding: 0 0 0 12px; }
}`

export const navPart = (item?: IComponent) => item?.inputs?.['data-ps-part']?.is

export const navList = (item: IComponent) =>
  item.children?.find(
    (child) => navPart(child) === 'nav-list' || navPart(child) === 'nav-panel',
  )

export const navTitle = (item: IComponent) =>
  item.children?.find((child) => navPart(child) === 'nav-trigger') ?? item

export const navEntries = (menu: IComponent) => {
  const entries: { item: IComponent; depth: number }[] = []
  const visit = (owner: IComponent, depth: number) => {
    for (const item of navList(owner)?.children ?? []) {
      if (navPart(item) === 'nav-dropdown' || navPart(item) === 'nav-link') {
        entries.push({ item, depth })
        visit(item, depth + 1)
      }
    }
  }
  visit(menu, 0)
  return entries
}

export const navParts: IBuiltinPart[] = [
  {
    role: 'nav-toggle',
    editorStyle: (item, editor) => ({
      display: editor?.selectedComponent?.id === item.id ? 'block' : 'none',
    }),
  },
  {
    role: 'nav-list',
    editorStyle: (item) =>
      item.parent?.inputs?.['data-ps-layout']?.is === 'vertical'
        ? { 'flex-direction': 'column', 'align-items': 'stretch' }
        : {},
  },
  {
    role: 'nav-panel',
    editorStyle: (panel, editor) => {
      for (let node = editor?.selectedComponent; node; node = node.parent) {
        if (node.id === panel.parent?.id) {
          return navPart(panel.parent?.parent) === 'nav-panel'
            ? { display: 'flex', position: 'static', 'box-shadow': 'none' }
            : { display: 'flex' }
        }
      }
      return { display: 'none' }
    },
  },
]

const part = (name: string) => ({ 'data-ps-part': makeInput('data-ps-part', name) })

export const navLabel = (label: string) =>
  label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export const makeNavLink = (label: string, href: string, page?: IPage): IComponent => ({
  id: navMenuItemId,
  name: 'NavItem',
  tag: Tag.A,
  content: navLabel(label),
  style: { custom: {}, mixins: [navMenuItemStyleId] },
  inputs: {
    ...part('nav-link'),
    href: makeInput('href', href),
    ...(page && {
      pageId: makeInput('pageId', page.root.id, false),
      pageName: makeInput('pageName', page.name, false),
    }),
  },
})

export const navMenuItem = makeNavLink('Home', '/')

const trigger = (label: string, mobile = false): IComponent => ({
  id: tempChildId,
  name: mobile ? 'MenuToggle' : 'DropdownButton',
  tag: Tag.Button,
  content: navLabel(label),
  inputs: {
    ...part(mobile ? 'nav-toggle' : 'nav-trigger'),
    type: makeInput('type', 'button'),
    'aria-expanded': makeInput('aria-expanded', 'false'),
    ...(mobile && { 'aria-label': makeInput('aria-label', 'Menu') }),
  },
  style: {
    mixins: [navMenuItemStyleId],
    custom: defaultStyle({
      'font-size': 'inherit',
      'font-family': 'inherit',
      border: 'none',
      background: 'transparent',
      'text-align': 'left',
    }),
  },
})

export const makeNavDropdown = (label: string): IComponent => ({
  id: tempChildId,
  name: 'NavDropdown',
  tag: Tag.Div,
  inputs: part('nav-dropdown'),
  style: { custom: defaultStyle({ position: 'relative' }) },
  children: [
    trigger(label),
    {
      id: tempChildId,
      name: 'DropdownLinks',
      tag: Tag.Div,
      inputs: part('nav-panel'),
      style: {
        custom: defaultStyle({
          position: 'absolute',
          top: '100%',
          left: '0',
          'z-index': '100',
          'flex-direction': 'column',
          'min-width': '180px',
          padding: '6px',
          'background-color': '#fff',
          color: '#1e293b',
          'border-radius': '8px',
          'box-shadow': '0 6px 24px #0002',
        }),
      },
    },
  ],
})

export const makeNavMenu = (home?: IPage): IComponent => ({
  id: navMenuId,
  name: 'NavMenu',
  tag: Tag.Nav,
  style: { custom: {}, mixins: [navMenuStyle.id] },
  inputs: {
    ...part('nav'),
    'aria-label': makeInput('aria-label', 'Navigation'),
    'data-ps-layout': makeInput('data-ps-layout', 'horizontal'),
    'data-ps-open': makeInput('data-ps-open', 'hover'),
    'data-ps-mobile': makeInput('data-ps-mobile', 'menu'),
  },
  events: {
    appear: { name: 'appear', behaviors: [{ behaviorId: navDisclosureId }] },
    clickOutside: { name: 'clickOutside', behaviors: [{ behaviorId: navDisclosureId }] },
  },
  editorEvents: {
    OnPageChange: {
      name: EditorEventName.OnPageChange,
      behaviors: [{ behaviorId: navMenuChangeBehaviorId }],
    },
    OnPageRemove: {
      name: EditorEventName.OnPageRemove,
      behaviors: [{ behaviorId: navMenuChangeBehaviorId }],
    },
  },
  children: [
    trigger('☰', true),
    {
      id: tempChildId,
      name: 'NavLinks',
      tag: Tag.Div,
      inputs: part('nav-list'),
      style: {
        custom: defaultStyle({
          display: 'flex',
          'align-items': 'center',
          'flex-wrap': 'wrap',
          'min-height': '36px',
        }),
      },
      children: [home ? makeNavLink(home.name, home.route, home) : navMenuItem],
    },
  ],
})

export const navMenu = makeNavMenu()
