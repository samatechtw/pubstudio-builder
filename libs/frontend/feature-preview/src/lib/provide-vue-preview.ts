import { inject, provide, shallowReactive, watch } from 'vue'
import { ApiInjectionKey } from '@pubstudio/frontend/data-access-injection'
import { previewLibraryKey } from '@pubstudio/frontend/util-render'
import { IVueEmbedBundle } from '@pubstudio/shared/type-site'
import runtime from 'vue/dist/vue.runtime.global.prod.js?raw'

const literal = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

export function provideVuePreview(siteId?: string) {
  const api = inject(ApiInjectionKey)
  const following = shallowReactive(new Map<string, IVueEmbedBundle | undefined>())
  watch(
    () => [...following.keys()],
    (keys, _, cleanup) => {
      if (!keys.length || !api || !siteId) {
        return
      }
      let active = true
      let timer: ReturnType<typeof setTimeout>
      async function poll() {
        try {
          const { data } = await api!.authRequest({
            method: 'GET',
            url: 'sites/' + siteId + '/vue-components?latest=true',
          })
          if (active) {
            const latest = new Map((data as IVueEmbedBundle[]).map((v) => [v.key, v]))
            for (const key of keys) {
              const version = latest.get(key)
              if (following.get(key)?.versionId !== version?.versionId) {
                following.set(key, version)
              }
            }
          }
        } catch (error) {
          if (active) {
            console.warn('Could not refresh component library', error)
          }
        } finally {
          if (active) {
            timer = setTimeout(poll, 1500)
          }
        }
      }
      cleanup(() => {
        active = false
        clearTimeout(timer)
      })
      void poll()
    },
  )
  provide(previewLibraryKey, {
    following,
    toggle(key) {
      if (following.has(key)) {
        following.delete(key)
      } else {
        following.set(key, undefined)
      }
    },
    frame(pin, inputs) {
      // Only the selected bundle and its scalar props enter this opaque-origin frame.
      return `<!doctype html><meta name="referrer" content="no-referrer"><div id="app"></div>
<script>${runtime.replace(/<\/script/gi, '<\\/script')}
const root = document.querySelector('#app')
function failed(message) {
  root.textContent = message + ' '
  const retry = document.createElement('button')
  retry.textContent = 'Retry'
  retry.onclick = () => { root.replaceChildren(); start().catch(error => failed(error.message)) }
  root.append(retry)
}
const css = ${literal(pin.css ?? null)}
async function start() {
  if (css) await new Promise((ok, fail) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.onload = ok
    link.onerror = () => fail(Error('Could not load component styles'))
    link.href = css
    document.head.append(link)
  })
  const script = document.createElement('script')
  script.src = ${literal(pin.js)}
  script.onerror = () => failed('Could not load component script')
  script.onload = () => {
    if (!script.pubstudioComponent) return failed('Bundle did not register')
    const app = Vue.createApp(script.pubstudioComponent, ${literal(inputs)})
    app.config.errorHandler = error => failed(error.message)
    app.mount(root)
  }
  document.head.append(script)
}
start().catch(error => failed(error.message))
</script>`
    },
  })
}
