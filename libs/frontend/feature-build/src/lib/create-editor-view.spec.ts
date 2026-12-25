// @vitest-environment happy-dom
import { TextSelection } from 'prosemirror-state'
import { ref } from 'vue'
import {
  createComponentEditorView,
  createTranslationEditorView,
} from './create-editor-view'

const editSelectedComponent = vi.fn()
vi.mock('./use-build', () => ({ useBuild: () => ({ editSelectedComponent }) }))
vi.mock('@pubstudio/frontend/feature-site-store', () => ({
  useSiteSource: () => ({ site: ref() }),
}))
vi.mock('./command-wrap/translations', () => ({ setTranslations: vi.fn() }))

it('only unwraps the paragraph when the component is edited', () => {
  const content = '<div class="pm-p">See <u>details</u></div>'
  const view = createComponentEditorView({ content }, document.createElement('div'))!
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 4)))
  expect(editSelectedComponent).not.toHaveBeenCalled()
  view.dispatch(view.state.tr.insertText('Read'))
  expect(editSelectedComponent).toHaveBeenCalledWith({ content: 'Read <u>details</u>' })
  view.destroy()
})

it('keeps inline marks in the same paragraph for translation line splitting', () => {
  const content = '<div class="pm-p">See <u>details</u></div>'
  const translation = ref({
    code: 'en',
    key: 'link',
    originalKey: 'link',
    text: content,
    isNew: false,
  })
  const view = createTranslationEditorView(
    { content, translation },
    document.createElement('div'),
  )!
  view.dispatch(view.state.tr.insertText('Read', 1, 4))
  expect(translation.value.text).toBe('<div class="pm-p">Read <u>details</u></div>')
  view.destroy()
})
