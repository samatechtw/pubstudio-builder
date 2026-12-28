import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { ComponentArgPrimitive } from '@pubstudio/shared/type-site'
import { parseI18n } from './render-helpers'

it('uses active and English translations before computing inputs once per render', () => {
  const { context, pages } = deserializeSite(JSON.stringify(mockSerializedSite))!
  const component = pages['/home'].root
  context.i18n = { fr: { title: 'Titre' }, en: { title: 'Title', hello: 'Hello' } }
  const read = vi.fn(() => 'input')
  const input = { type: ComponentArgPrimitive.String, is: 'input' }
  component.inputs = {
    title: { ...input, name: 'title' },
    hello: { ...input, name: 'hello' },
    label: { ...input, name: 'label' },
  }
  Object.defineProperty(component.inputs.label, 'is', { get: read })
  const render = (content: string) => parseI18n(context, component, 'fr', content)
  expect(render('${title} ${hello}')).toBe('Titre Hello')
  expect(read).not.toHaveBeenCalled()
  expect(render('${label} ${missing} ${label} ${constructor}')).toBe(
    'input ${missing} input ${constructor}',
  )
  expect(read).toHaveBeenCalledOnce()
})

it('leaves tokens outside display text untouched', () => {
  const { context, pages } = deserializeSite(JSON.stringify(mockSerializedSite))!
  const component = pages['/home'].root
  component.inputs = {
    label: { name: 'label', type: ComponentArgPrimitive.String, is: 'text' },
  }
  const markup =
    '<!-- ${label} --><style>/* ${label} */</style><script>"${label}"</script>'
  expect(parseI18n(context, component, 'en', markup + '<i>${label}</i>')).toBe(
    markup + '<i>text</i>',
  )
})
