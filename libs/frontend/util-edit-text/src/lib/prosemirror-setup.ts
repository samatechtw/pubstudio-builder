import { gapCursor } from 'prosemirror-gapcursor'
import { history } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import {
  DOMParser as ProseDOMParser,
  DOMSerializer,
  Fragment,
  Schema,
} from 'prosemirror-model'
import { Command, EditorState, EditorStateConfig, Plugin } from 'prosemirror-state'
import { baseKeymap } from './base-keymap'
import { buildInputRules } from './input-rules'
import { buildKeymap } from './keymap'

export interface IProsemirrorSetupOptions {
  content: string
  schema: Schema
  mapKeys?: { [key: string]: Command }
  plugins?: EditorStateConfig['plugins']
  overwriteBaseKeys?: string[]
}

export function prosemirrorSetup(options: IProsemirrorSetupOptions): EditorState {
  const {
    content: contentOption,
    schema,
    mapKeys,
    plugins: pluginsOption,
    overwriteBaseKeys,
  } = options

  const baseKeyBinding = { ...baseKeymap }
  overwriteBaseKeys?.forEach((key) => {
    delete baseKeyBinding[key]
  })

  const plugins = [
    buildInputRules(schema),
    keymap(buildKeymap(schema, mapKeys)),
    keymap(baseKeyBinding),
    gapCursor(),
    history(),
    new Plugin({
      props: {
        attributes: {
          // Make ProseMirror editor not tab-focusable so pressing Tab in the builder
          // selects the next component correctly.
          tabindex: '-1',
          class: 'pm-style',
        },
      },
    }),
    ...(pluginsOption ?? []),
  ]
  const content = new DOMParser().parseFromString(contentOption, 'text/html')
  return EditorState.create({
    doc: ProseDOMParser.fromSchema(schema).parse(content),
    plugins,
  })
}

export function fragmentToHtml(
  schema: Schema,
  content: Fragment,
  keepParagraphs = false,
): string {
  const paragraph = content.firstChild
  const unwrap =
    !keepParagraphs &&
    content.childCount === 1 &&
    paragraph &&
    paragraph.type === schema.nodes.paragraph &&
    paragraph.children.every((node) => node.type !== schema.nodes.hard_break)
  const fragment = unwrap ? paragraph.content : content
  const div = document.createElement('div')
  div.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(fragment))
  return div.innerHTML
}

export function editorStateToHtml(
  schema: Schema,
  state: EditorState,
  keepParagraphs = false,
): string | undefined {
  // Cleared containers can accept children again.
  if (!state.doc.textContent) {
    return undefined
  }
  return fragmentToHtml(schema, state.doc.content, keepParagraphs)
}

export function editorStateTextContent(schema: Schema, state: EditorState): string {
  const fragment = DOMSerializer.fromSchema(schema).serializeFragment(state.doc.content)
  return fragment.textContent ?? ''
}
