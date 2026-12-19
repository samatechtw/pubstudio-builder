// @vitest-environment happy-dom
import { createSSRApp, h, nextTick } from 'vue'
import { ComponentArgPrimitive, ISiteContext, Tag } from '@pubstudio/shared/type-site'
import { enablePublishedEmbeds } from './managed-vue'
import { renderVueComponent } from './render-vue-component'

it('hydrates two instances from the same pinned bundle and stylesheet', async () => {
  const context = {
    components: {},
    theme: { variables: {} },
    vueComponents: {
      counter: {
        key: 'counter',
        versionId: 1,
        js: '/counter.js',
        css: '/counter.css',
        manifest: {
          schemaVersion: 1,
          displayName: 'Counter',
          props: {
            label: { type: 'string', default: 'default label' },
            id: { type: 'string', default: 'component-id' },
          },
        },
      },
    },
  } as unknown as ISiteContext
  const embed = (id: string, label?: string) =>
    renderVueComponent(
      context,
      {
        id,
        name: id,
        tag: Tag.Vue,
        style: { custom: {} },
        inputs: {
          managedKey: {
            name: 'managedKey',
            type: ComponentArgPrimitive.String,
            is: 'counter',
          },
          label: { name: 'label', type: ComponentArgPrimitive.String, is: label },
        },
      },
      { id },
    )
  const root = document.createElement('div')
  root.innerHTML = '<main><div id="one"></div><div id="two"></div></main>'
  const placeholder = root.querySelector('#one')
  const append = vi.spyOn(document.head, 'append').mockImplementation(() => {})
  const app = createSSRApp({
    render: () => h('main', [embed('one', 'one'), embed('two')]),
  })
  try {
    enablePublishedEmbeds()
    app.mount(root)
    expect(root.querySelector('#one')).toBe(placeholder)
    await nextTick()
    expect(append).toHaveBeenCalledTimes(2)
    const [[script], [style]] = append.mock.calls as [
      [HTMLScriptElement],
      [HTMLLinkElement],
    ]
    expect(script.getAttribute('src')).toBe('/counter.js')
    expect(style.getAttribute('href')).toBe('/counter.css')
    Object.assign(script, {
      pubstudioComponent: ({ label, id }: { label: string; id: string }) =>
        h('button', { 'data-id': id }, label),
    })
    script.dispatchEvent(new Event('load'))
    style.dispatchEvent(new Event('load'))
    await vi.waitFor(() => expect(root.textContent).toBe('onedefault label'))
    expect(root.querySelector('#one')).toBe(placeholder)
    expect(placeholder?.querySelector('button')?.dataset.id).toBe('component-id')
  } finally {
    app.unmount()
    vi.restoreAllMocks()
  }
})
