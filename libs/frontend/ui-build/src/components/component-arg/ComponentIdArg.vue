<template>
  <div
    class="component-id-arg"
    @mouseenter="hovering = true"
    @mouseleave="hovering = false"
  >
    <STMultiselect
      :value="value?.toString()"
      :forceLabel="target?.name"
      :placeholder="t('build.component_id')"
      :options="components"
      labelKey="label"
      valueKey="id"
      searchable
      :clearable="false"
      @select="update($event?.id)"
    />
    <button
      type="button"
      class="pick-component"
      :title="t('build.pick_component')"
      :aria-pressed="picking"
      @click.stop="componentPicker = picking ? undefined : update"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="7" />
        <path d="M12 1v6m0 10v6M1 12h6m10 0h6" />
      </svg>
    </button>
  </div>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, ref, watchEffect } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import { STMultiselect } from '@samatech/vue-components'
import { IBehaviorArg, IComponentInput } from '@pubstudio/shared/type-site'
import { IUpdateComponentArgPayload } from './i-update-component-arg-payload'
import {
  componentPicker,
  hoveredComponentArgId,
} from '@pubstudio/frontend/feature-build-event'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'

const { t } = useI18n()
const { site } = useSiteSource()

const emit = defineEmits<{
  (e: 'update:arg', payload: IUpdateComponentArgPayload): void
}>()
const props = defineProps<{
  arg: IComponentInput | IBehaviorArg
  value: unknown
}>()

const hovering = ref(false)
const target = computed(
  () => site.value.context.components[props.value?.toString() ?? ''],
)

watchEffect((onCleanup) => {
  if (hovering.value && target.value) {
    hoveredComponentArgId.value = target.value.id
    onCleanup(() => {
      hoveredComponentArgId.value = undefined
    })
  }
})

const components = computed(() =>
  Object.values(site.value.context.components).map(({ id, name }) => ({
    id,
    label: `${name} (${id})`,
  })),
)

const picking = computed(() => componentPicker.value === update)

const cancel = () => {
  if (picking.value) {
    componentPicker.value = undefined
  }
}

const update = (value?: string) => {
  cancel()
  if (value) {
    emit('update:arg', { name: props.arg.name, value })
  }
}

onBeforeUnmount(cancel)
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

.component-id-arg {
  display: flex;
  align-items: center;
  gap: 4px;
}
.st-multiselect {
  flex: 1;
  min-width: 0;
}
.pick-component {
  display: flex;
  width: 24px;
  padding: 2px;
  border: none;
  background: transparent;
  cursor: pointer;
  &:hover,
  &[aria-pressed='true'] {
    color: $color-primary;
    background: $grey-100;
  }
}
</style>
