<template>
  <Modal :show="showVueComponentModal" cls="vue-component-modal" @cancel="hide">
    <h2>Vue components</h2>
    <template v-if="hosted">
      <button :disabled="busy" @click="refresh">Refresh library</button>
      <button :disabled="busy" @click="pair">Connect a local project</button>
      <button :disabled="busy" @click="disconnect">Disconnect projects</button>
      <div v-if="command">
        <p>Run this command in your Vue project within 10 minutes.</p>
        <code>{{ command }}</code>
        <button :disabled="busy" @click="copyCommand">Copy command</button>
      </div>
      <p v-if="!versions.length && !busy">
        Push a component from a linked project to add it here.
      </p>
      <label v-if="versions.length"
        >Library version
        <select v-model="selectedId" :disabled="busy">
          <option v-for="v in versions" :key="v.versionId" :value="v.versionId">
            {{ v.manifest.displayName }} · {{ v.key }} · v{{ v.versionId }}
          </option>
        </select>
      </label>
      <template v-if="selected">
        <p v-if="pinned && pinned.versionId !== selected.versionId">
          {{
            selected.versionId > pinned.versionId ? 'Update available' : 'Earlier version'
          }}
          · New instances use draft v{{ pinned.versionId }}.
        </p>
        <ul v-if="changes.length">
          <li v-for="change in changes" :key="change">{{ change }}</li>
        </ul>
        <label v-if="affected.length"
          ><input v-model="reset" type="checkbox" :disabled="busy" /> Clear incompatible
          overrides on
          {{ affected.map((a) => a.description).join(', ') }}
        </label>
        <button
          :disabled="busy"
          draggable="true"
          title="Click to add or drag onto the page"
          @dragstart="drag.dragstart"
          @drag="drag.drag"
          @dragend="drag.dragend"
          @click="insert()"
        >
          Add {{ (pinned ?? selected).manifest.displayName }}
        </button>
        <button
          v-if="pinned && pinned.versionId !== selected.versionId"
          :disabled="busy || (!!affected.length && !reset)"
          @click="update"
        >
          Use update in draft
        </button>
      </template>
    </template>
    <p v-else>Connect a platform-hosted site to use the component library.</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="modal-actions">
      <button @click="hide">Close</button>
    </div>
  </Modal>
</template>

<script lang="ts" setup>
import { computed, inject, ref, watch } from 'vue'
import { Modal } from '@pubstudio/frontend/ui-widgets'
import { pushCommand } from '@pubstudio/frontend/data-access-command'
import { ApiInjectionKey } from '@pubstudio/frontend/data-access-injection'
import { addComponentToParent } from '@pubstudio/frontend/feature-build'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { useSiteVersion } from '@pubstudio/frontend/feature-site-version'
import { useDragDrop } from '@pubstudio/frontend/feature-render-builder'
import { BuilderDragDataType } from '@pubstudio/frontend/type-builder'
import { makeAddBuiltinComponentData } from '@pubstudio/frontend/util-command-data'
import { vueComponentKey } from '@pubstudio/frontend/util-component'
import { vueComponentId } from '@pubstudio/frontend/util-ids'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ComponentArgPrimitive, IVueEmbedBundle } from '@pubstudio/shared/type-site'
import { useVueComponent } from '../lib/use-vue-component'

const api = inject(ApiInjectionKey)
const { site, apiSiteId, siteStore } = useSiteSource()
const draft = useSiteVersion()
const { showVueComponentModal } = useVueComponent()
const versions = ref<IVueEmbedBundle[]>([])
const selectedId = ref<number>()
const selected = computed(() =>
  versions.value.find((v) => v.versionId === selectedId.value),
)
const pinned = computed(
  () => selected.value && site.value.context.vueComponents?.[selected.value.key],
)
const command = ref('')
const error = ref('')
const busy = ref(false)
const reset = ref(false)
const hosted = computed(() => !!api && /^[a-f0-9-]{36}$/i.test(apiSiteId.value ?? ''))
const url = () => 'sites/' + apiSiteId.value + '/vue-components'
const hide = () => {
  showVueComponentModal.value = false
}
// Ignore responses from a previous site or a closed picker.
let session = 0
async function run(action: (current: () => boolean) => Promise<void>) {
  if (busy.value) return
  const id = session
  const current = () => id === session
  busy.value = true
  error.value = ''
  try {
    await action(current)
  } catch (e) {
    if (current()) error.value = e instanceof Error ? e.message : JSON.stringify(e)
  } finally {
    if (current()) busy.value = false
  }
}

const refresh = () =>
  run(async (current) => {
    const res = await api!.authRequest({ method: 'GET', url: url() })
    if (!current()) return
    const key =
      selected.value?.key ?? vueComponentKey(site.value.editor?.selectedComponent)
    versions.value = res.data as IVueEmbedBundle[]
    selectedId.value = (
      versions.value.find((version) => version.key === key) ?? versions.value[0]
    )?.versionId
  })

watch([showVueComponentModal, apiSiteId], ([show]) => {
  session++
  busy.value = false
  command.value = ''
  reset.value = false
  error.value = ''
  versions.value = []
  if (show && hosted.value) void refresh()
})

const pair = () =>
  run(async (current) => {
    const res = await api!.authRequest({ method: 'POST', url: url() + '/pairing' })
    if (!current()) return
    const { code } = res.data as { code: string }
    const origin = new URL(api!.baseUrl, location.href).origin
    command.value = `pubstudio link ${code} --api ${origin}`
  })

const copyCommand = () => run(() => navigator.clipboard.writeText(command.value))

const disconnect = () =>
  run(async (current) => {
    if (!window.confirm('Revoke all upload credentials and pairing codes for this site?'))
      return
    await api!.authRequest({ method: 'DELETE', url: url() + '/pairing' })
    if (current()) command.value = ''
  })

type Prop = IVueEmbedBundle['manifest']['props'][string]
const describe = (prop: Prop) =>
  [
    prop.type,
    prop.required ? 'required' : 'optional',
    prop.default !== undefined && 'default ' + JSON.stringify(prop.default),
    prop.label && 'label ' + prop.label,
  ]
    .filter(Boolean)
    .join(', ')

const changes = computed(() => {
  if (
    !pinned.value ||
    !selected.value ||
    pinned.value.versionId === selected.value.versionId
  )
    return []
  const before = pinned.value.manifest.props
  const after = selected.value.manifest.props
  const names = new Set([...Object.keys(before), ...Object.keys(after)])
  return [...names].flatMap((name) => {
    if (!Object.hasOwn(before, name)) return [`Added ${name} (${describe(after[name])})`]
    if (!Object.hasOwn(after, name)) return [`Removed ${name}`]
    const from = describe(before[name])
    const to = describe(after[name])
    return from === to ? [] : [`${name} changed from ${from} to ${to}`]
  })
})

const affected = computed(() => {
  const next = selected.value
  if (!next) return []
  return Object.values(site.value.context.components)
    .filter((c) => vueComponentKey(c) === next.key)
    .flatMap((c) =>
      Object.entries(c.inputs ?? {})
        .filter(
          ([name, input]) =>
            name !== 'managedKey' && input.type !== next.manifest.props[name]?.type,
        )
        .map(([name, oldInput]) => ({
          description: c.name + ' (' + c.id + ').' + name,
          command: {
            type: CommandType.SetComponentInput,
            data: { componentId: c.id, oldInput },
          },
        })),
    )
})
watch(
  () => [selectedId.value, ...affected.value.map((a) => a.description)].join('|'),
  () => {
    reset.value = false
  },
)
const pinCommand = (after: IVueEmbedBundle): ICommand => ({
  type: CommandType.SetVueVersion,
  data: { key: after.key, before: pinned.value, after },
})
async function saveEdit(commands: ICommand[]) {
  const id = session
  pushCommand(site.value, CommandType.Group, { commands })
  await siteStore.save(site.value, { immediate: true })
  if (siteStore.saveError) throw Error(siteStore.saveError.message)
  if (id === session) hide()
}
const insert = (parentId?: string, parentIndex?: number) =>
  run(async (current) => {
    await draft.ensureDraft()
    if (!current()) return
    const pin = pinned.value ?? selected.value!
    const data = addComponentToParent(
      site.value,
      { id: vueComponentId, parentId, parentIndex },
      (parent) =>
        makeAddBuiltinComponentData(
          vueComponentId,
          parent,
          site.value.editor?.selectedComponent?.id,
        ),
    )
    if (!data) throw Error('Choose a page first')
    data.name = pin.manifest.displayName
    data.sourceId = undefined
    data.inputs = {
      managedKey: { name: 'managedKey', type: ComponentArgPrimitive.String, is: pin.key },
    }
    const commands: ICommand[] = pinned.value ? [] : [pinCommand(pin)]
    commands.push({ type: CommandType.AddComponent, data })
    await saveEdit(commands)
  })
const drag = computed(() =>
  useDragDrop({
    site: site.value,
    componentId: vueComponentId,
    getParentId: () => undefined,
    getComponentIndex: () => 0,
    getDraggedElement: (e) => e.target as HTMLElement,
    addData: { type: BuilderDragDataType.VueComponent, id: vueComponentId, insert },
  }),
)
const update = () =>
  run(async (current) => {
    await draft.ensureDraft()
    if (!current()) return
    if (affected.value.length && !reset.value)
      throw Error('Confirm which overrides to clear')
    await saveEdit([pinCommand(selected.value!), ...affected.value.map((a) => a.command)])
  })
</script>

<style scoped>
:global(body.dragging-mode .vue-component-modal) {
  opacity: 0;
  pointer-events: none;
}
.vue-component-modal :deep(.modal-inner) {
  width: min(600px, 95vw);
  max-height: 90vh;
  overflow-y: auto;
  overflow-wrap: anywhere;
}
h2 {
  margin-bottom: 14px;
}
label,
code,
p,
ul {
  display: block;
  margin: 12px 0;
}
code {
  padding: 10px;
  background: #f1f3f4;
  overflow-wrap: anywhere;
  user-select: all;
}
select {
  max-width: 100%;
  margin-left: 8px;
}
button {
  margin: 4px;
  cursor: pointer;
}
button:disabled {
  cursor: default;
  opacity: 0.6;
}
</style>
