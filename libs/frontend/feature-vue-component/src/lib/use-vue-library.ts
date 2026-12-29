import { computed, inject, ref, shallowRef, watch } from 'vue'
import { ApiInjectionKey } from '@pubstudio/frontend/data-access-injection'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { PSApi, toApiError } from '@pubstudio/frontend/util-api'
import { vueComponentKey } from '@pubstudio/frontend/util-component'
import { IVueEmbedBundle } from '@pubstudio/shared/type-site'
import { useVueComponent } from './use-vue-component'

export function useVueLibrary() {
  const api = inject(ApiInjectionKey)
  const { site, apiSiteId } = useSiteSource()
  const { showVueComponentModal } = useVueComponent()
  const hosted = computed(() => !!api && /^[a-f0-9-]{36}$/i.test(apiSiteId.value ?? ''))
  const url = () => 'sites/' + apiSiteId.value + '/vue-components'
  const busy = ref(false)
  const error = ref('')
  const command = ref('')
  const notice = ref('')
  watch(command, (value, _, cleanup) => {
    if (!value) {
      return
    }
    const timer = setTimeout(
      () => {
        command.value = ''
        notice.value =
          'Link command expired. Generate another if you still need to connect.'
      },
      10 * 60 * 1000,
    )
    cleanup(() => clearTimeout(timer))
  })
  const setupOpen = ref(false)
  const library = shallowRef(new Map<string, IVueEmbedBundle[]>())
  const key = ref('')
  const versionId = ref<number>()
  const versions = computed(() => library.value.get(key.value) ?? [])
  const selected = computed(() =>
    versions.value.find((v) => v.versionId === versionId.value),
  )
  const pinned = computed(() => site.value.context.vueComponents?.[key.value])

  // A request can finish after the picker closes or the editor switches sites.
  let session = 0
  async function run(action: (current: () => boolean, api: PSApi) => Promise<void>) {
    if (busy.value || !api) {
      return
    }
    const id = session
    const current = () => id === session
    busy.value = true
    error.value = notice.value = ''
    try {
      await action(current, api)
    } catch (e) {
      if (!current()) {
        return
      }
      const failure = e && typeof e === 'object' ? toApiError(e) : undefined
      error.value =
        failure?.status === 403
          ? 'Only the site owner can manage Vue components.'
          : failure?.message ||
            (e instanceof Error ? e.message : 'Could not reach the library. Try again.')
    } finally {
      if (current()) {
        busy.value = false
      }
    }
  }

  function selectComponent(next: string) {
    key.value = next
    versionId.value = versions.value[0]?.versionId
  }

  const refresh = () =>
    run(async (current, api) => {
      const res = await api.authRequest<IVueEmbedBundle[]>({ method: 'GET', url: url() })
      if (!current()) {
        return
      }
      // The API returns the last push first, including a push of an older version.
      const groups = new Map<string, IVueEmbedBundle[]>()
      for (const version of res.data) {
        const group = groups.get(version.key)
        if (group) {
          group.push(version)
        } else {
          groups.set(version.key, [version])
        }
      }
      const preferred = key.value || vueComponentKey(site.value.editor?.selectedComponent)
      library.value = groups
      selectComponent(
        preferred && groups.has(preferred)
          ? preferred
          : (groups.keys().next().value ?? ''),
      )
      setupOpen.value = !groups.size
    })

  watch(
    [showVueComponentModal, apiSiteId],
    ([show]) => {
      session++
      busy.value = setupOpen.value = false
      command.value = error.value = notice.value = key.value = ''
      library.value = new Map()
      if (show && hosted.value) {
        void refresh()
      }
    },
    { immediate: true },
  )

  const pair = () =>
    run(async (current, api) => {
      const res = await api.authRequest<{ code: string }>({
        method: 'POST',
        url: url() + '/pairing',
      })
      if (!current()) {
        return
      }
      const { code } = res.data
      const origin = new URL(api.baseUrl, location.href).origin
      command.value = `pubstudio link ${code} --api ${origin}`
    })

  const disconnect = () =>
    run(async (current, api) => {
      if (
        !window.confirm(
          'Revoke all upload tokens and unused codes for this site? Existing embeds will keep working.',
        )
      ) {
        return
      }
      await api.authRequest({ method: 'DELETE', url: url() + '/pairing' })
      if (!current()) {
        return
      }
      command.value = ''
      notice.value = 'All projects disconnected.'
    })

  return {
    showVueComponentModal,
    hosted,
    notice,
    busy,
    error,
    run,
    refresh,
    library,
    key,
    selectComponent,
    versions,
    versionId,
    selected,
    pinned,
    setupOpen,
    command,
    pair,
    disconnect,
  }
}
