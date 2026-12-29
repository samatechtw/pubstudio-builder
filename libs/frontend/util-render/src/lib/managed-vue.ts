import {
  Component,
  defineComponent,
  h,
  inject,
  InjectionKey,
  onErrorCaptured,
  onMounted,
  PropType,
  shallowRef,
  watch,
} from 'vue'
import { IVueEmbedBundle } from '@pubstudio/shared/type-site'

interface PreviewLibrary {
  following: Map<string, IVueEmbedBundle | undefined>
  toggle(key: string): void
  frame(pin: IVueEmbedBundle, inputs: Record<string, unknown>): string
}
export const previewLibraryKey: InjectionKey<PreviewLibrary> = Symbol('preview-library')
const bundles = new Map<string, Promise<Component>>()
let published = false
export const enablePublishedEmbeds = () => {
  published = true
}

function load(pin: IVueEmbedBundle) {
  const existing = bundles.get(pin.js)
  if (existing) {
    return existing
  }
  const script = document.createElement('script') as HTMLScriptElement & {
    pubstudioComponent?: Component
  }
  const style = document.createElement('link')
  const js = new Promise<Component>((ok, fail) => {
    script.onload = () => {
      if (script.pubstudioComponent) {
        ok(script.pubstudioComponent)
      } else {
        fail(Error('Bundle did not register'))
      }
    }
    script.onerror = () => fail(Error('Could not load component script'))
    script.src = pin.js
    document.head.append(script)
  })
  const css =
    pin.css &&
    new Promise<void>((ok, fail) => {
      style.rel = 'stylesheet'
      style.onload = () => ok()
      style.onerror = () => fail(Error('Could not load component styles'))
      style.href = pin.css!
      document.head.append(style)
    })
  const ready = Promise.all([js, css])
    .then(([component]) => component)
    .catch((error) => {
      bundles.delete(pin.js)
      script.remove()
      style.remove()
      throw error
    })
  bundles.set(pin.js, ready)
  return ready
}

export const ManagedVue = defineComponent({
  inheritAttrs: false,
  props: {
    pin: { type: Object as PropType<IVueEmbedBundle>, required: true },
    inputs: { type: Object as PropType<Record<string, unknown>>, required: true },
  },
  setup(props, { attrs }) {
    const preview = inject(previewLibraryKey, undefined)
    const mounted = shallowRef(false)
    const component = shallowRef<Component>()
    const error = shallowRef('')
    onMounted(() => {
      mounted.value = true
    })
    onErrorCaptured((err) => {
      error.value = String(err)
      return false
    })
    watch(
      () => [mounted.value, props.pin.js],
      async (_, __, cleanup) => {
        let active = true
        cleanup(() => {
          active = false
        })
        component.value = undefined
        error.value = ''
        if (!mounted.value || !published || preview) {
          return
        }
        try {
          const loaded = await load(props.pin)
          if (active) {
            component.value = loaded
          }
        } catch (err) {
          if (active) {
            error.value = String(err)
          }
        }
      },
    )
    return () => {
      const pin = preview?.following.get(props.pin.key) ?? props.pin
      if (!mounted.value) {
        return h('div', attrs)
      }
      const inputs: Record<string, unknown> = {}
      for (const [name, prop] of Object.entries(pin.manifest.props)) {
        const override = props.inputs[name]
        const value = typeof override === prop.type ? override : prop.default
        if (value !== undefined) {
          inputs[name] = value
        }
      }
      if (preview) {
        return h('div', attrs, [
          pin.key !== pin.js &&
            h('label', [
              h('input', {
                type: 'checkbox',
                checked: preview.following.has(pin.key),
                onChange: () => preview.toggle(pin.key),
              }),
              'Follow updates',
            ]),
          h('iframe', {
            sandbox: 'allow-scripts',
            referrerpolicy: 'no-referrer',
            title: pin.manifest.displayName,
            srcdoc: preview.frame(pin, inputs),
          }),
        ])
      }
      if (component.value && !error.value)
      // Keep builder attributes on the placeholder, even for multi-root components.
      {
        return h('div', attrs, [h(component.value, inputs)])
      }
      return h('div', attrs)
    }
  },
})
