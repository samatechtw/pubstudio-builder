<template>
  <section v-if="list" class="nav-settings" @keydown.stop>
    <div class="heading">{{ t('build.nav_menu') }}</div>
    <label v-for="(options, key) in settings" :key="key" class="setting">
      {{ t('nav.' + key) }}
      <select
        :value="menu.inputs?.['data-ps-' + key]?.is"
        @change="configure(key, $event)"
      >
        <option v-for="value in options" :key="value" :value="value">
          {{ t('nav.' + value) }}
        </option>
      </select>
    </label>
    <Checkbox
      class="home"
      :item="{ label: t('build.include_home'), checked: homeLinks.length > 0 }"
      @checked="toggleHome"
    />
    <div
      v-for="{ item, depth } in entries"
      :key="item.id"
      class="nav-entry"
      :style="{ paddingLeft: depth * 12 + 'px' }"
    >
      <button class="title" :title="t('edit')" @click="edit(item)">
        {{ navList(item) ? '▾ ' : '' }}{{ navText(item) }}
      </button>
      <button
        :aria-label="t('nav.up')"
        :disabled="item.parent?.children?.[0] === item"
        @click="actions.reorder(item, -1)"
      >
        ↑
      </button>
      <button
        :aria-label="t('nav.down')"
        :disabled="item.parent?.children?.at(-1) === item"
        @click="actions.reorder(item, 1)"
      >
        ↓
      </button>
      <button :aria-label="t('delete')" @click="remove(item)">×</button>
    </div>
    <div v-if="!draft" class="buttons">
      <button class="add-link" @click="create(false)">+ {{ t('build.link') }}</button>
      <button class="add-dropdown" @click="create(true)">
        + {{ t('nav.dropdown') }}
      </button>
    </div>
    <form v-else class="nav-form" @submit.prevent="save" @keydown.esc="draft = undefined">
      <label v-if="draft.target !== 'dropdown'">
        {{ t('nav.destination') }}
        <select v-model="draft.target" class="destination" @change="changeTarget">
          <option v-for="page in pages" :key="page.route" :value="page.route">
            {{ page.name }} · {{ page.route }}
          </option>
          <option value="url">{{ t('nav.custom') }}</option>
        </select>
      </label>
      <input
        v-if="draft.target === 'url'"
        v-model.trim="draft.url"
        required
        placeholder="https://…"
        aria-label="URL"
      />
      <label>
        {{ t('build.label') }}
        <input
          v-model="draft.label"
          class="label-input"
          :placeholder="site.pages[draft.target]?.name"
          :required="!site.pages[draft.target]"
        />
      </label>
      <label v-if="groups.length">
        {{ t('nav.parent') }}
        <select v-model="draft.parent" class="parent">
          <option :value="list.id">{{ t('nav.top') }}</option>
          <option v-for="{ item } in groups" :key="item.id" :value="navList(item)?.id">
            {{ navText(item) }}
          </option>
        </select>
      </label>
      <div
        v-if="draft.target === 'url' && draft.url && !validNavUrl(draft.url)"
        class="error"
      >
        {{ t('nav.bad_url') }}
      </div>
      <div class="buttons">
        <button type="button" @click="draft = undefined">{{ t('cancel') }}</button>
        <button type="submit" class="primary">{{ t('save') }}</button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import { navActions, navText, validNavUrl } from '@pubstudio/frontend/feature-build'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { navEntries, navList } from '@pubstudio/frontend/util-builtin'
import { Checkbox } from '@pubstudio/frontend/ui-widgets'
import { IComponent } from '@pubstudio/shared/type-site'

const props = defineProps<{ menu: IComponent }>()
const { t } = useI18n()
const { site } = useSiteSource()
const settings = {
  layout: ['horizontal', 'vertical'],
  open: ['hover', 'click'],
  mobile: ['menu', 'inline'],
}
const actions = computed(() => navActions(site.value, props.menu))
const list = computed(() => navList(props.menu))
const entries = computed(() => navEntries(props.menu))
const pages = computed(() => site.value.pageOrder.map((route) => site.value.pages[route]))
const home = computed(() => site.value.pages[site.value.defaults.homePage])
const homeLinks = computed(() =>
  entries.value
    .filter(({ item }) => item.inputs?.pageId?.is === home.value.root.id)
    .map(({ item }) => item),
)
const draft = ref<{
  id?: string
  label: string
  url: string
  target: string
  parent: string
}>()
const groups = computed(() =>
  entries.value.filter(({ item }) => {
    if (!navList(item)) {
      return false
    }
    for (let node: IComponent | undefined = item; node; node = node.parent) {
      if (node.id === draft.value?.id) {
        return false
      }
    }
    return true
  }),
)

const configure = (key: string, event: Event) =>
  actions.value.configure('data-ps-' + key, (event.target as HTMLSelectElement).value)

const toggleHome = (checked: boolean) => {
  if (checked) {
    actions.value.save(list.value!, home.value.route, '', '')
  } else {
    actions.value.remove(...homeLinks.value)
  }
  draft.value = undefined
}

const remove = (item: IComponent) => {
  if (navList(item)?.children?.length && !window.confirm(t('nav.remove_group'))) {
    return
  }
  actions.value.remove(item)
  draft.value = undefined
}

const create = (dropdown: boolean) => {
  const page = pages.value.find(
    (page) => !entries.value.some(({ item }) => item.inputs?.pageId?.is === page.root.id),
  )
  draft.value = {
    label: '',
    url: '',
    target: dropdown ? 'dropdown' : (page?.route ?? 'url'),
    parent: list.value!.id,
  }
}

const changeTarget = () => {
  if (draft.value && draft.value.target !== 'url') {
    draft.value.label = ''
  }
}

const edit = (item: IComponent) => {
  const page = pages.value.find((page) => page.root.id === item.inputs?.pageId?.is)
  draft.value = {
    id: item.id,
    parent: item.parent!.id,
    label: navText(item),
    target: navList(item) ? 'dropdown' : (page?.route ?? 'url'),
    url: String(item.inputs?.href?.is ?? ''),
  }
}

const save = () => {
  if (!draft.value) {
    return
  }
  const { id, parent, target, label, url } = draft.value
  if (target === 'url' && !validNavUrl(url)) {
    return
  }
  if (!label.trim() && !site.value.pages[target]) {
    return
  }
  const item = entries.value.find(({ item }) => item.id === id)?.item
  const container = site.value.context.components[parent]
  if (!container || (id && !item)) {
    return
  }
  actions.value.save(container, target, label, url, item)
  draft.value = undefined
}
</script>

<style scoped lang="postcss">
@import '@theme/css/mixins.postcss';

.nav-settings {
  margin: 8px 16px 12px;
  font-size: 13px;
  border-bottom: 1px solid $grey-300;
  padding-bottom: 12px;
}
.heading {
  font-weight: 600;
  margin-bottom: 8px;
}
.setting,
.nav-entry,
.buttons {
  display: flex;
  align-items: center;
  gap: 4px;
}
.setting {
  justify-content: space-between;
  margin-top: 4px;
}
select,
input,
button {
  font: inherit;
  color: inherit;
  background: white;
  border: 1px solid $grey-300;
  padding: 5px 7px;
  border-radius: 4px;
  min-width: 0;
}
select,
button {
  cursor: pointer;
}
.setting select {
  width: 52%;
}
.home {
  margin: 10px 0;
}
.nav-entry {
  border-top: 1px solid $grey-300;
  padding: 3px 0;
}
.nav-entry button {
  background: transparent;
  border: 0;
}
.title {
  flex: 1;
  text-align: left;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
button:disabled {
  opacity: 0.35;
  cursor: default;
}
button:hover:enabled,
.primary {
  background: #e0edff;
  color: #153677;
}
.buttons {
  margin-top: 8px;
}
.buttons button {
  flex: 1;
}
.nav-form {
  display: grid;
  gap: 8px;
  padding: 10px;
  margin-top: 8px;
  background: #edf3fa;
  border-radius: 6px;
}
.nav-form label {
  display: grid;
  gap: 4px;
}
.error {
  color: #a11;
}
</style>
