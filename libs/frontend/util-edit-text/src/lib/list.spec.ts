// @vitest-environment happy-dom
import { EditorView } from 'prosemirror-view'
import { describe, expect, it } from 'vitest'
import { buildKeymap } from './keymap'
import { toggleList } from './list'
import { parseLinksDuringPaste } from './parse-links-during-paste'
import { editorStateToHtml, prosemirrorSetup } from './prosemirror-setup'
import { schemaText as schema } from './schema-text'

const setup = (content: string) =>
  prosemirrorSetup({ schema, content, plugins: [parseLinksDuringPaste(schema)] })

describe('text lists', () => {
  const paragraph = '<div class="pm-p">Some <em>text</em></div>'
  const nested = `<ol start="3"><li>${paragraph}<ul><li>${paragraph}</li></ul></li></ol>`

  it.each([paragraph + paragraph, nested, '<div class="pm-p">A<br>B</div>'])(
    'round trips %s',
    (html) => {
      expect(editorStateToHtml(schema, setup(html))).toBe(html)
    },
  )

  it.each([
    ['8', 'bullet_list', 'ul'],
    ['9', 'ordered_list', 'ol'],
  ] as const)('wraps with Ctrl+Shift+%s and toggles off', (key, type, tag) => {
    let state = setup(paragraph)
    const dispatch = (tr: typeof state.tr) => {
      state = state.apply(tr)
    }
    buildKeymap(schema)['Shift-Ctrl-' + key](state, dispatch)
    expect(editorStateToHtml(schema, state)).toBe(
      `<${tag}><li>${paragraph}</li></${tag}>`,
    )
    toggleList(type)(state, dispatch)
    expect(editorStateToHtml(schema, state)).toBe('Some <em>text</em>')
  })

  it.each([
    ['-', '<ul>'],
    ['3.', '<ol start="3">'],
  ])('starts a list after typing %s and a space', (prefix, tag) => {
    const view = new EditorView(null, { state: setup(prefix) })
    const pos = prefix.length + 1
    view.someProp('handleTextInput', (handle) =>
      handle(view, pos, pos, ' ', () => view.state.tr),
    )
    view.dispatch(view.state.tr.insertText('Item'))
    expect(editorStateToHtml(schema, view.state)).toMatch(tag)
    view.destroy()
  })

  it('still links URLs in plain text paste', () => {
    const view = new EditorView(null, { state: setup('') })
    const clipboardData = new DataTransfer()
    const text = 'See https://example.com'
    clipboardData.setData('text', text)
    view.pasteText(text, new ClipboardEvent('paste', { clipboardData }))
    expect(view.state.doc.textContent).toBe(text)
    expect(editorStateToHtml(schema, view.state)).toContain('href="https://example.com"')
    view.destroy()
  })

  it('pastes HTML lists with numbering and nesting but without external styles', () => {
    const view = new EditorView(null, { state: setup('') })
    view.pasteHTML('<ol start="5"><li><b>A</b><ul><li>B</li></ul></li><li>C</li></ol>')
    expect(editorStateToHtml(schema, view.state)).toBe(
      '<ol start="5"><li><div class="pm-p">A</div>' +
        '<ul><li><div class="pm-p">B</div></li></ul></li>' +
        '<li><div class="pm-p">C</div></li></ol>',
    )
    view.destroy()
  })
})
