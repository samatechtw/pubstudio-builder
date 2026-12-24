import { history, undo } from 'prosemirror-history'
import { Node } from 'prosemirror-model'
import { EditorState, TextSelection } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { updateLinkTransaction } from './prosemirror-utils'
import { schemaText as schema } from './schema-text'

const oldLink = schema.mark('link', { href: '/old' })
const newLink = schema.mark('link', { href: '/new', title: '/new', target: '_blank' })
const styles = [
  schema.mark('color', { color: 'red' }),
  schema.mark('strong', { 'font-weight': '600' }),
  schema.mark('font', { 'font-family': 'Georgia' }),
]
const underline = schema.mark('u')
const paragraph = (...content: Node[]) =>
  schema.node(
    'doc',
    null,
    schema.node('paragraph', null, [schema.text('('), ...content, schema.text(')')]),
  )

const expectUndo = (state: EditorState, original: Node) => {
  expect(
    undo(state, (tr) => {
      expect(state.apply(tr).doc.toJSON()).toEqual(original.toJSON())
    }),
  ).toBe(true)
}

describe('updateLinkTransaction', () => {
  const mixed = paragraph(
    schema.text('ab', [oldLink, ...styles, underline]),
    schema.text('cd', [oldLink, ...styles, schema.mark('em')]),
  )

  it('changes the URL and target without replacing mixed text or moving the cursor', () => {
    const state = EditorState.create({
      doc: mixed,
      selection: TextSelection.create(mixed, 3),
      plugins: [history()],
    })
    const edited = state.apply(
      updateLinkTransaction(state, 2, 6, 'abcd', '/new', '_blank'),
    )
    expect(edited.selection.eq(state.selection)).toBe(true)
    expect(
      edited.doc.eq(
        paragraph(
          schema.text('ab', [newLink, ...styles, underline]),
          schema.text('cd', [newLink, ...styles, schema.mark('em')]),
        ),
      ),
    ).toBe(true)
    expectUndo(edited, mixed)
  })

  it('keeps shared styles without restoring underline when replacing text', () => {
    const state = EditorState.create({ doc: mixed, plugins: [history()] })
    const edited = state.apply(
      updateLinkTransaction(state, 2, 6, 'replacement', '/new', '_blank'),
    )
    expect(
      edited.doc.eq(paragraph(schema.text('replacement', [newLink, ...styles]))),
    ).toBe(true)
    expectUndo(edited, mixed)
  })

  it('keeps shared underline but drops colors that differ in the middle', () => {
    const red = schema.text('a', [oldLink, underline, styles[0]])
    const blue = schema.text('b', [
      oldLink,
      underline,
      schema.mark('color', { color: 'blue' }),
    ])
    const state = EditorState.create({ doc: paragraph(red, blue, red) })
    const edited = state.apply(
      updateLinkTransaction(state, 2, 5, 'new', '/new', '_blank'),
    )
    expect(edited.doc.eq(paragraph(schema.text('new', [newLink, underline])))).toBe(true)
  })
})
