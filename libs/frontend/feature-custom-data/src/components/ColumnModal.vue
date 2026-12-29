<template>
  <Modal
    :show="!pendingChange"
    cls="column-modal"
    :cancelByClickingOutside="false"
    escapeEvent="keyup"
    @cancel="cancel"
  >
    <div class="modal-title">
      {{ t(column ? 'custom_data.edit_column' : 'custom_data.add_column') }}
    </div>
    <div v-if="!column" class="modal-text">
      {{ t('custom_data.add_col_text') }}
    </div>
    <ColumnForm :showDelete="false" :readOnlyDefault="!!column" :info="draft" />
    <ErrorMessage v-if="errorKey" :error="t(errorKey)" />
    <div class="column-actions">
      <PSButton :text="t('save')" :disabled="loading" @click="confirm" />
      <PSButton :text="t('cancel')" secondary :disabled="loading" @click="cancel" />
      <button
        v-if="column && Object.keys(table.columns).length > 1"
        class="remove-column"
        :title="t('custom_data.remove_column')"
        :disabled="loading"
        @click="pendingChange = { remove: column.name }"
      >
        <Trash color="#b7436a" />
      </button>
    </div>
  </Modal>
  <ConfirmModal
    v-if="pendingChange && column"
    show
    escapeEvent="keyup"
    :title="
      'remove' in pendingChange
        ? t('custom_data.remove_warning', { field: column.name })
        : t('custom_data.rename_column', {
            field: column.name,
            name: pendingChange.newName,
          })
    "
    :text="referenced ? t('custom_data.policy_warning') : undefined"
    @confirm="saveChange(pendingChange)"
    @cancel="pendingChange = undefined"
  />
</template>

<script lang="ts" setup>
import { computed, ref, toRefs } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import {
  ConfirmModal,
  ErrorMessage,
  Modal,
  PSButton,
  Trash,
} from '@pubstudio/frontend/ui-widgets'
import {
  ICustomTableColumn,
  ICustomTableViewModel,
} from '@pubstudio/shared/type-api-site-custom-data'
import ColumnForm from './ColumnForm.vue'
import { columnChange, columnDraft, columnFromDraft } from '../lib/edit-column'
import { IColumnChange } from '../lib/i-edit-column'
import { usesField } from '../lib/public-access'
import { useDataTable } from '../lib/use-data-table'
import { verifyColumn } from '../lib/verify-column'

const { t } = useI18n()
const props = defineProps<{
  siteId: string
  table: ICustomTableViewModel
  column?: ICustomTableColumn
}>()
const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'created'): void
  (e: 'changed', table: ICustomTableViewModel): void
}>()

const { siteId, column, table } = toRefs(props)
const { addColumn, modifyColumn, loading, errorKey } = useDataTable(siteId)
const draft = ref(columnDraft(props.column))
const pendingChange = ref<IColumnChange>()
const referenced = computed(
  () => column.value && usesField(table.value.public_access, column.value.name),
)

const cancel = () => {
  if (!loading.value) {
    errorKey.value = undefined
    emit('cancel')
  }
}

const confirm = async () => {
  errorKey.value = verifyColumn(draft.value)
  if (errorKey.value) {
    return
  }

  const info = columnFromDraft(draft.value)
  if (!column.value) {
    await addColumn(table.value.name, info)
    if (!errorKey.value) {
      emit('created')
    }
    return
  }
  const change = columnChange(column.value, info)
  if (!change) {
    cancel()
  } else if (change.newName && referenced.value) {
    pendingChange.value = change
  } else {
    await saveChange(change)
  }
}

const saveChange = async (change: IColumnChange) => {
  pendingChange.value = undefined
  const updated = await modifyColumn(table.value.name, change)
  if (updated) {
    emit('changed', updated)
  }
}
</script>

<style lang="postcss">
.column-modal {
  .modal-inner {
    max-width: 90%;
    width: 560px;
  }
  .column-actions {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-top: 16px;
  }
  .remove-column {
    background: none;
    border: none;
    padding: 0;
    margin-left: auto;
    width: 24px;
    cursor: pointer;
  }
}
</style>
