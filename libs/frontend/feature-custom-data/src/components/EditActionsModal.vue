<template>
  <Modal
    :show="true"
    cls="edit-actions-modal"
    :cancelByClickingOutside="false"
    escapeEvent="keyup"
    @cancel="emit('cancel')"
  >
    <div class="modal-title">
      {{ t('custom_data.edit_actions') }}
    </div>
    <div class="modal-text">
      {{ t('custom_data.actions_text') }}
    </div>
    <div class="edit-actions">
      <EditActionRow
        v-for="(event, index) in newEvents"
        :key="index"
        :label="`${t('action')} ${index + 1}`"
        :triggers="triggers"
        :eventTypes="eventTypes"
        :action="event"
        :columns="columns"
        @update:action="newEvents[index] = $event"
        @removeAction="removeAction(index)"
      />
      <div class="add-action" @click="addAction">
        {{ t('custom_data.add_action') }}
      </div>
    </div>
    <ErrorMessage v-if="error" :error="error" />
    <div class="edit-actions-buttons">
      <PSButton :text="t('save')" :animate="saving" class="save-button" @click="save" />
      <PSButton
        :text="t('cancel')"
        :secondary="true"
        class="cancel-button"
        @click="emit('cancel')"
      />
    </div>
  </Modal>
</template>

<script lang="ts" setup>
import { ErrorMessage, Modal, PSButton } from '@pubstudio/frontend/ui-widgets'
import {
  ICustomTableEvent,
  ICustomTableViewModel,
} from '@pubstudio/shared/type-api-site-custom-data'
import { useI18n } from 'petite-vue-i18n'
import { ref, toRefs } from 'vue'
import { useDataTable } from '../lib/use-data-table'
import EditActionRow from './EditActionRow.vue'
import { checkRecipientsError } from '../lib/check-recipients-error'

const props = defineProps<{
  siteId: string
  table: ICustomTableViewModel
}>()
const { table, siteId } = toRefs(props)
const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'changed', table: ICustomTableViewModel): void
}>()

const { t } = useI18n()

const columns = ['id', ...Object.keys(table.value.columns)].filter(
  (name) => name !== table.value.public_access.update?.code_column,
)
const newEvents = ref<ICustomTableEvent[]>(
  table.value.events.map(({ options, ...event }) => ({
    ...event,
    options: { ...options, recipients: [...options.recipients] },
  })),
)
const error = ref()
const saving = ref(false)

const selectEntry = (key: string) => {
  return {
    label: t(`custom_data.${key}`),
    value: key,
  }
}

const triggers = [selectEntry('AddRow'), selectEntry('UpdateRow')]
const eventTypes = [selectEntry('EmailRow')]

const addAction = () => {
  newEvents.value.push({
    event_type: 'EmailRow',
    trigger: 'AddRow',
    options: { recipients: [] },
  })
}

const removeAction = (index: number) => {
  newEvents.value.splice(index, 1)
}

const validateEvents = (): boolean => {
  if (newEvents.value.length > 10) {
    error.value = t('errors.CustomDataMaxEvents')
    return false
  }
  for (const event of newEvents.value) {
    if (checkRecipientsError(event.options.recipients)) {
      error.value = t('errors.CustomDataInvalidEmail')
      return false
    }
  }
  return true
}

const save = async () => {
  if (!validateEvents()) {
    return
  }
  const { errorKey, updateTableEvents } = useDataTable(siteId)
  for (const { options } of newEvents.value) {
    if (!options.subject?.trim()) {
      delete options.subject
    }
    if (!options.body?.trim()) {
      delete options.body
    }
  }
  saving.value = true
  await updateTableEvents(table.value.name, newEvents.value)
  saving.value = false
  if (errorKey.value) {
    error.value = t(errorKey.value)
  } else {
    emit('changed', { ...table.value, events: newEvents.value })
    emit('cancel')
  }
}
</script>

<style lang="postcss">
@import '@theme/css/mixins.postcss';

.edit-actions-modal {
  .modal-inner {
    max-height: 95%;
    overflow-y: auto;
    max-width: 90%;
    width: 560px;
  }
}

.edit-actions {
  @mixin flex-col;
  align-items: center;
  justify-content: center;
  margin-top: 4px;
}
.add-action {
  @mixin text-medium 14px;
  color: $color-primary;
  margin-top: 8px;
  cursor: pointer;
}
.edit-actions-buttons {
  margin-top: 16px;
}
.save-button {
  margin-right: 24px;
}
</style>
