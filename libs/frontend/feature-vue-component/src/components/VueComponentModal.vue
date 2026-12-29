<template>
  <Modal :show="showVueComponentModal" cls="vue-component-modal" @cancel="hide">
    <section role="dialog" aria-labelledby="vue-title" class="picker">
      <h2 id="vue-title" ref="title" tabindex="-1" @vue:mounted="title?.focus()">
        Vue components
      </h2>
      <template v-if="hosted">
        <div class="row">
          <strong>Site library</strong>
          <button class="link" :disabled="busy" @click="refresh">
            <Reload color="currentColor" /> Refresh library
          </button>
        </div>
        <template v-if="selected && adding">
          <div class="fields">
            <label>
              <span>Component</span>
              <select
                :value="key"
                :disabled="busy"
                @change="selectComponent(($event.target as HTMLSelectElement).value)"
              >
                <option v-for="[id, group] in library" :key="id" :value="id">
                  {{ group[0].manifest.displayName }} · {{ id }}
                </option>
              </select>
            </label>
            <label>
              <span>Version</span>
              <select v-model="versionId" :disabled="busy">
                <option
                  v-for="(v, i) in versions"
                  :key="v.versionId"
                  :value="v.versionId"
                >
                  {{ versionLabel(v.versionId, i === 0) }}
                </option>
              </select>
            </label>
          </div>
          <div v-if="switching && pinned" class="review">
            <strong>
              Switch the draft from v{{ pinned.versionId }} to v{{ selected.versionId }}?
            </strong>
            <p>
              This updates all instances of {{ pinned.manifest.displayName }}. Publish
              when you’re ready for visitors to see the change.
            </p>
            <ul v-if="changes.length">
              <li v-for="change in changes" :key="change">
                {{ change }}
              </li>
            </ul>
            <label v-if="affected.length" class="confirm">
              <input v-model="reset" type="checkbox" :disabled="busy" />
              Clear incompatible overrides on
              {{ affected.map((a) => a.description).join(', ') }}
            </label>
            <PSButton
              size="small"
              :disabled="busy || (!!affected.length && !reset)"
              text="Use update in draft"
              @click="update"
            />
          </div>
          <div class="row add">
            <p>Click to add or drag onto the page.</p>
            <PSButton
              :text="`Add ${adding.manifest.displayName} · v${adding.versionId}`"
              size="small"
              :secondary="!!switching"
              :disabled="busy"
              :draggable="!busy"
              @dragstart="drag.dragstart"
              @drag="drag.drag"
              @dragend="drag.dragend"
              @click="insert()"
            />
          </div>
        </template>
        <span v-else-if="busy && !setupOpen" role="status">Loading components…</span>
        <p v-else-if="!error">
          Push a Vue 3 component from your project, then refresh the library.
        </p>
        <div class="setup">
          <button class="link" :aria-expanded="setupOpen" @click="setupOpen = !setupOpen">
            <span aria-hidden="true" class="chevron"></span> Connect a local project
          </button>
          <div v-if="setupOpen" class="steps">
            <p>
              Run the link command in your Vue project with the PubStudio CLI. It works
              once and expires in 10 minutes.
            </p>
            <p v-if="notice" role="status">
              {{ notice }}
            </p>
            <code v-if="command">{{ command }}</code>
            <div class="row">
              <PSButton
                size="small"
                :disabled="busy"
                :text="
                  command ? (copied ? 'Copied' : 'Copy command') : 'Generate link command'
                "
                @click="command ? copyCommand() : pair()"
              />
              <button v-if="command" class="link" :disabled="busy" @click="pair">
                Generate new command
              </button>
            </div>
            <p>Replace the example path with your component’s file path.</p>
            <code>pubstudio components push ./src/Counter.vue</code>
            <button class="link disconnect" :disabled="busy" @click="disconnect">
              Disconnect projects
            </button>
          </div>
        </div>
      </template>
      <span v-else>Open a hosted site you own to connect a Vue project.</span>
      <p v-if="error" role="alert">
        {{ error }}
      </p>
    </section>
  </Modal>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { Modal, PSButton, Reload } from '@pubstudio/frontend/ui-widgets'
import { pushCommand } from '@pubstudio/frontend/data-access-command'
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
import { useVueLibrary } from '../lib/use-vue-library'
import { propChanges } from '../lib/prop-changes'

const { site, siteStore } = useSiteSource()
const draft = useSiteVersion()
const {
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
} = useVueLibrary()
const title = ref<HTMLElement>()
const hide = () => {
  showVueComponentModal.value = false
}
function versionLabel(id: number, lastPush: boolean) {
  return ['v' + id, lastPush && 'Last push', id === pinned.value?.versionId && 'Draft']
    .filter(Boolean)
    .join(' · ')
}

const adding = computed(() => pinned.value ?? selected.value)
const switching = computed(
  () => pinned.value && pinned.value.versionId !== versionId.value,
)
const changes = computed(() =>
  switching.value && pinned.value && selected.value
    ? propChanges(pinned.value, selected.value)
    : [],
)
const reset = ref(false)
const copied = ref(false)
watch(command, () => {
  copied.value = false
})
const copyCommand = () =>
  run(async (current) => {
    try {
      await navigator.clipboard.writeText(command.value)
      if (current()) {
        copied.value = true
      }
    } catch {
      throw Error('Select the command and copy it manually.')
    }
  })

const affected = computed(() => {
  const next = selected.value
  if (!switching.value || !next) {
    return []
  }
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
  () =>
    [
      pinned.value?.versionId,
      versionId.value,
      ...affected.value.map((a) => a.description),
    ].join('|'),
  () => {
    reset.value = false
  },
)
const pinCommand = (after: IVueEmbedBundle): ICommand => ({
  type: CommandType.SetVueVersion,
  data: { key: after.key, before: pinned.value, after },
})
async function saveEdit(commands: ICommand[], current: () => boolean) {
  pushCommand(site.value, CommandType.Group, { commands })
  await siteStore.save(site.value, { immediate: true })
  if (siteStore.saveError) {
    throw Error(siteStore.saveError.message)
  }
  if (current()) {
    hide()
  }
}
async function prepareDraft(current: () => boolean) {
  const before = pinned.value?.versionId
  await draft.ensureDraft()
  if (!current()) {
    return false
  }
  if (before !== pinned.value?.versionId) {
    throw Error('The draft version changed. Review it before continuing.')
  }
  return true
}
const insert = (parentId?: string, parentIndex?: number) =>
  run(async (current) => {
    if (!(await prepareDraft(current))) {
      return
    }
    const pin = adding.value
    if (!pin) {
      return
    }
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
    if (!data) {
      throw Error('Choose a page first')
    }
    data.name = pin.manifest.displayName
    data.sourceId = undefined
    data.inputs = {
      managedKey: { name: 'managedKey', type: ComponentArgPrimitive.String, is: pin.key },
    }
    const commands: ICommand[] = pinned.value ? [] : [pinCommand(pin)]
    commands.push({ type: CommandType.AddComponent, data })
    await saveEdit(commands, current)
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
    if (!(await prepareDraft(current))) {
      return
    }
    if (!selected.value || !switching.value) {
      return
    }
    if (affected.value.length && !reset.value) {
      throw Error('Confirm which overrides to clear')
    }
    await saveEdit(
      [pinCommand(selected.value), ...affected.value.map((a) => a.command)],
      current,
    )
  })
</script>

<style lang="postcss">
@import '@theme/css/mixins.postcss';

body.dragging-mode .vue-component-modal {
  opacity: 0;
  pointer-events: none;
}
.vue-component-modal .modal-inner {
  width: min(560px, 94vw);
  max-height: 92dvh;
  overflow-y: auto;
  overflow-wrap: anywhere;
  border-radius: 12px;
  color: $color-title;
  .picker,
  .steps,
  .review {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    font-size: 14px;
    line-height: 1.45;
  }
  h2 {
    @mixin title 25px;
    padding-right: 24px;
    outline: none;
  }
  p {
    color: $grey-700;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
  }
  .link {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    border: 0;
    background: none;
    padding: 3px 0;
    font: inherit;
    font-weight: 600;
    color: $color-primary;
    cursor: pointer;
    svg {
      @mixin size 16px;
    }
    &:hover {
      text-decoration: underline;
    }
    &:disabled {
      color: $color-disabled;
      cursor: default;
    }
  }
  .fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 170px;
    gap: 12px;
  }
  select {
    display: block;
    width: 100%;
    margin-top: 5px;
    padding: 9px;
    border: 1px solid $grey-300;
    border-radius: 6px;
    background: white;
    color: inherit;
    font: inherit;
    text-overflow: ellipsis;
  }
  .review {
    background: $blue-100;
    border-radius: 8px;
    padding: 14px;
    gap: 8px;
    justify-items: start;
  }
  ul {
    margin: 0;
    list-style: disc;
    padding-left: 18px;
  }
  .confirm {
    cursor: pointer;
  }
  .p-button {
    max-width: 100%;
    .button-text {
      min-width: 0;
    }
    height: auto;
    min-height: 38px;
    padding: 8px 16px;
    letter-spacing: normal;
    white-space: normal;
    &:enabled {
      background-color: $color-primary;
      &:hover {
        background-color: $blue-700;
      }
    }
    &:focus-visible {
      outline: 2px solid $color-primary;
      outline-offset: 2px;
    }
    &.secondary:enabled {
      background: white;
      border: 1px solid $color-primary;
      color: $color-primary;
      &:hover {
        background: $blue-100;
      }
    }
  }
  .add .p-button:enabled {
    margin-left: auto;
    cursor: grab;
  }
  .setup {
    padding-top: 14px;
    border-top: 1px solid $divider;
  }
  .chevron {
    @mixin size 8px;
    margin: 0 4px 0 2px;
    border: solid currentColor;
    border-width: 0 2px 2px 0;
    transform: rotate(-45deg);
  }
  [aria-expanded='true'] .chevron {
    transform: rotate(45deg);
  }
  .steps {
    margin-top: 12px;
    gap: 10px;
  }
  code {
    padding: 10px 12px;
    border-radius: 6px;
    background: $dark-purple-700;
    font: 13px/1.5 monospace;
    color: white;
    user-select: all;
  }
  .disconnect,
  [role='alert'] {
    color: $color-error-light;
  }
  .disconnect {
    justify-self: start;
    font-size: 13px;
  }
  @media (max-width: 520px) {
    .fields {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
</style>
