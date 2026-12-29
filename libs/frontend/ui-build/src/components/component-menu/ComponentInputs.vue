<template>
  <div class="component-inputs">
    <EditMenuTitle
      :title="t('inputs')"
      :showAdd="!isCustomInstance && !managedPin"
      @add="
        emit('showEditInput', {
          name: '',
          type: ComponentArgPrimitive.String,
          default: '',
          attr: true,
          is: '',
        })
      "
    />
    <div v-if="managedPin" class="vue-version">
      <span>{{ managedPin.manifest.displayName }} · v{{ managedPin.versionId }}</span>
      <span v-if="managedPin.key === managedPin.js">Copied from another site</span>
      <button
        v-else
        type="button"
        class="view-versions"
        @click="showVueComponentModal = true"
      >
        View versions
      </button>
    </div>
    <ComponentInputRow
      v-for="input in inputArray"
      :key="input[0]"
      :property="input[0]"
      :label="managedPin?.manifest.props[input[0]]?.label"
      :value="(input[1] ?? '').toString()"
      :argType="getArgType(input[0])"
      :tag="component.tag"
      :componentId="component.id"
      :showEditInput="!isCustomInstance && !managedPin"
      :showReset="!!component.inputs && Object.hasOwn(component.inputs, input[0])"
      :error="getError(input[0], input[1])"
      @editInput="emit('showEditInput', { ...mergedInputs[input[0]] })"
      @update="setInput(input[0], $event)"
      @reset="emit('removeInput', input[0])"
    >
      <Assets
        v-if="isImgSrcInput(input[0])"
        class="edit-icon asset-icon"
        @click="showSelectAssetModal = true"
      />
    </ComponentInputRow>
    <SelectAssetModal
      :show="showSelectAssetModal"
      :initialSiteId="siteIdProp"
      :contentTypes="contentTypes"
      :initialUrl="component.inputs?.src?.is as string"
      @cancel="showSelectAssetModal = false"
      @select="onImageAssetSelected"
      @externalUrl="onImageUrlSelected"
    />
  </div>
</template>

<script lang="ts" setup>
import { navPart } from '@pubstudio/frontend/util-builtin'
import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { vueComponentKey } from '@pubstudio/frontend/util-component'
import { maxLinesInput, resolveInput } from '@pubstudio/frontend/util-render'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { computed, toRefs } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import {
  ComponentArgPrimitive,
  ComponentArgType,
  IComponent,
  IComponentInput,
  Tag,
} from '@pubstudio/shared/type-site'
import { useVueComponent } from '@pubstudio/frontend/feature-vue-component'
import { Assets } from '@pubstudio/frontend/ui-widgets'
import { SelectAssetModal } from '@pubstudio/frontend/feature-site-assets'
import { urlFromAsset } from '@pubstudio/frontend/util-asset'
import { ISiteAssetViewModel } from '@pubstudio/shared/type-api-platform-site-asset'
import ComponentInputRow from './ComponentInputRow.vue'
import { useSelectAsset, validateComponentArg } from '@pubstudio/frontend/feature-build'
import EditMenuTitle from '../EditMenuTitle.vue'

const { t } = useI18n()
const { site } = useSiteSource()
const { showVueComponentModal } = useVueComponent()
const { showSelectAssetModal, contentTypes } = useSelectAsset()

const props = defineProps<{
  component: IComponent
  siteId: string
}>()
const { component, siteId: siteIdProp } = toRefs(props)

const emit = defineEmits<{
  (e: 'setInput', input: IComponentInput): void
  (e: 'showEditInput', input: IComponentInput | undefined): void
  (e: 'removeInput', property: string): void
}>()

const getError = (property: string, value: unknown): boolean => {
  const prop = managedPin.value?.manifest.props[property]
  if (prop && value === undefined) {
    return !!prop.required
  }
  const argType = getArgType(property)
  return !validateComponentArg(argType, value)
}

const managedPin = computed(() => {
  const key = vueComponentKey(component.value)
  return key ? site.value.context.vueComponents?.[key] : undefined
})
const getArgType = (property: string): ComponentArgType => {
  return mergedInputs.value[property]?.type ?? ComponentArgPrimitive.String
}

const mergedInputs = computed<Record<string, IComponentInput>>(() => {
  const { inputs, customSourceId } = component.value
  const custom = resolveComponent(site.value.context, customSourceId)
  const merged = { ...custom?.inputs, ...inputs }
  const pin = managedPin.value
  if (!pin) {
    return merged
  }

  // Only expose declared props. The version owns defaults and each instance owns overrides.
  const props: Record<string, IComponentInput> = {}
  for (const [name, prop] of Object.entries(pin.manifest.props)) {
    props[name] = Object.hasOwn(merged, name)
      ? merged[name]
      : {
          name,
          type: prop.type as ComponentArgPrimitive,
          is: undefined,
          default: prop.default,
        }
  }
  return props
})

const inputArray = computed(() => {
  const inputs: Record<string, unknown> = {}

  for (const [key, input] of Object.entries(mergedInputs.value)) {
    if (key === maxLinesInput) {
      continue
    }
    if (
      String(navPart(component.value)).startsWith('nav') &&
      (key.startsWith('data-ps-') ||
        ['pageName', 'pageId', 'aria-expanded'].includes(key))
    ) {
      continue
    }
    inputs[key] = resolveInput(site.value.context, input.is ?? input.default, false)
  }
  return Object.entries(inputs).sort((entryA, entryB) =>
    entryA[0].localeCompare(entryB[0]),
  )
})

const setInput = (property: string, newValue: unknown) => {
  const newInput = { ...mergedInputs.value[property], is: newValue }
  if (managedPin.value) {
    delete newInput.default
  }
  emit('setInput', newInput)
}

const isImgSrcInput = (property: string) => {
  return component.value.tag === Tag.Img && property === 'src'
}

const onImageAssetSelected = (asset: ISiteAssetViewModel) => {
  showSelectAssetModal.value = false
  setInput('src', urlFromAsset(asset))
}

const onImageUrlSelected = (url: string) => {
  showSelectAssetModal.value = false
  setInput('src', url)
}

const isCustomInstance = computed(() => !!component.value.customSourceId)
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

.vue-version {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 0;
  font-size: 13px;
  overflow-wrap: anywhere;
  .view-versions {
    border: 0;
    padding: 0;
    background: none;
    font: inherit;
    color: $color-primary;
    cursor: pointer;
    &:hover {
      text-decoration: underline;
    }
  }
}
.component-inputs {
  width: 100%;
  padding: 0 16px;
}
</style>
