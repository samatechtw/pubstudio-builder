import {
  commandsWithBuiltins,
  commandValidationError,
  getMissingBuiltinFields,
  lightboxCommands,
  popupCommands,
} from '@pubstudio/frontend/data-access-command'
import {
  builtinComponents,
  lightboxGallery,
  popup,
} from '@pubstudio/frontend/util-builtin'
import { makeAddBuiltinComponentData } from '@pubstudio/frontend/util-command-data'
import { CommandType } from '@pubstudio/shared/type-command'
import { IAddComponentData } from '@pubstudio/shared/type-command-data'
import { Tag } from '@pubstudio/shared/type-site'
import { defineOp } from '../op/define-op'
import { constraint, examplePageRoute, mustResolveComponent } from '../op/op-helpers'
import { componentIdField, CSS_PROPERTIES, TAGS } from '../schema/fields'
import { num, obj, str } from '../schema/schema'
import {
  addComponentOp,
  IComponentCreateInput,
  MAX_TREE_DEPTH,
  MAX_TREE_NODES,
} from './component'

const position = {
  parentId: componentIdField(),
  parentIndex: num().optional().desc('Child index. Defaults to appending.'),
}

export const insertBuiltinOp = defineOp<IAddComponentData>()({
  name: 'insertBuiltin',
  command: CommandType.AddComponent,
  title: 'Insert a builtin component',
  description:
    'Insert a complete builtin from read({builtins:true}) with its children, styles and behaviors.',
  input: obj({ ...position, sourceId: str().desc('Builtin component sourceId.') }),
  derived: [
    'tag',
    'name',
    'content',
    'role',
    'style',
    'events',
    'editorEvents',
    'children',
    'inputs',
    'state',
    ...addComponentOp.derived,
  ],
  omitted: {
    hidden: 'Editor tree state.',
    customComponentId: 'Builtins are independent copies.',
    instanceOverrides: 'Only for custom instances.',
  },
  *resolve({ site }, { parentId, parentIndex, sourceId }) {
    const parent = mustResolveComponent(site, parentId)
    if (!Object.hasOwn(builtinComponents, sourceId)) {
      constraint('Unknown builtin. See read({builtins:true}).')
    }
    const data = makeAddBuiltinComponentData(
      sourceId,
      parent,
      site.editor?.selectedComponent?.id,
      site.pages[site.defaults.homePage],
    )
    if (!data || data.parentId !== parentId) {
      constraint('Choose a container as the parent.')
    }
    data.parentIndex = parentIndex
    const error = commandValidationError(site, { type: CommandType.AddComponent, data })
    if (error) {
      constraint(error)
    }
    yield* commandsWithBuiltins(
      site,
      CommandType.AddComponent,
      data,
      getMissingBuiltinFields(site, sourceId),
    )
    if (sourceId === lightboxGallery.id && data.id) {
      yield* lightboxCommands(site, mustResolveComponent(site, data.id))
    } else if (sourceId === popup.id && data.id) {
      yield* popupCommands(site, mustResolveComponent(site, data.id))
    }
  },
  example: (site) => ({
    parentId: site.pages[examplePageRoute(site)].root.id,
    sourceId: lightboxGallery.id,
  }),
})

const inlineStyles = (css: string) =>
  css
    .split(';')
    .filter((rule) => rule.trim())
    .map((rule) => {
      const colon = rule.indexOf(':')
      const key = rule.slice(0, colon).trim().toLowerCase()
      const property = CSS_PROPERTIES.find((p) => p === key)
      const value = rule.slice(colon + 1).trim()
      if (
        colon < 1 ||
        !property ||
        !value ||
        /[{}]/.test(value.replace(/\$\{[\w-]+\}/g, ''))
      ) {
        constraint('Unsupported inline style: ' + rule)
      }
      return { property, value }
    })

const attributes = new Set([
  'alt',
  'title',
  'href',
  'target',
  'rel',
  'src',
  'type',
  'placeholder',
  'name',
  'value',
  'for',
  'width',
  'height',
])
const htmlInput = (name: string, value: string) => {
  if (!attributes.has(name) && !/^(aria|data)-[\w-]+$/.test(name)) {
    constraint('Unsupported attribute: ' + name)
  }
  if (name === 'href' || name === 'src') {
    const url = URL.parse(value, 'https://example.org')
    if (!url || !['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
      constraint('Unsupported URL: ' + value)
    }
  }
  return { name, value }
}

const htmlTree = (html: string): IComponentCreateInput => {
  const template = document.createElement('template')
  template.innerHTML = html
  const roots = Array.from(template.content.childNodes).filter(
    (node) => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim(),
  )
  if (roots.length !== 1 || !(roots[0] instanceof HTMLElement)) {
    constraint('Supply one HTML root element.')
  }
  let count = 0
  const visit = (element: HTMLElement, depth: number): IComponentCreateInput => {
    if (++count > MAX_TREE_NODES || depth > MAX_TREE_DEPTH) {
      constraint('HTML exceeds the component tree limits.')
    }
    const tag = TAGS.find((t) => t.toLowerCase() === element.localName)
    if (!tag || tag === Tag.Vue || tag === Tag.Svg) {
      constraint('Unsupported HTML tag: ' + element.localName)
    }
    const node: IComponentCreateInput = { tag }
    for (const { name, value } of Array.from(element.attributes)) {
      if (name === 'style') {
        node.style = inlineStyles(value)
      } else {
        node.inputs ??= []
        node.inputs.push(htmlInput(name, value))
      }
    }
    if (!element.children.length) {
      if (element.textContent) {
        node.content = element.innerHTML
      }
    } else {
      node.children = []
      for (const child of Array.from(element.childNodes)) {
        if (child.nodeType === Node.ELEMENT_NODE) {
          node.children.push(visit(child as HTMLElement, depth + 1))
        } else if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) {
          const span = document.createElement('span')
          span.textContent = child.textContent
          node.children.push(visit(span, depth + 1))
        }
      }
    }
    return node
  }
  return visit(roots[0], 1)
}

export const insertHtmlOp = defineOp<IAddComponentData>()({
  name: 'insertHtml',
  command: CommandType.AddComponent,
  title: 'Insert HTML',
  description:
    'Convert one HTML element to editable components. Use inline CSS and literal theme tokens. Classes, ids, scripts, stylesheets and event handlers are unsupported. Use div for sections.',
  input: obj({
    ...position,
    html: str().desc(
      `One HTML tree with up to ${MAX_TREE_NODES} nodes and ${MAX_TREE_DEPTH} levels.`,
    ),
  }),
  derived: [...addComponentOp.derived, 'tag', 'content', 'inputs', 'children', 'style'],
  omitted: {
    ...addComponentOp.omitted,
    sourceId: 'Fresh components only.',
    customComponentId: 'Fresh components only.',
    role: 'Use editComponent.',
    name: 'Use editComponent.',
    state: 'Use setComponentState.',
    events: 'Use setComponentEvent.',
  },
  resolve: (ctx, { html, ...position }) =>
    addComponentOp.resolve(ctx, { ...position, ...htmlTree(html) }),
  example: (site) => ({
    parentId: site.pages[examplePageRoute(site)].root.id,
    html: '<div style="display:flex"><h2>Welcome</h2></div>',
  }),
})
