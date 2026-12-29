<template>
  <Modal
    show
    cls="public-access-modal"
    :cancelByClickingOutside="false"
    :disableClose="saving"
    escapeEvent="keyup"
    @cancel="!saving && emit('cancel')"
  >
    <div class="modal-title">{{ t('custom_data.public_access') }}</div>
    <div class="table-name">{{ table.name }}</div>
    <fieldset :disabled="saving">
      <section>
        <label class="access-option">
          <input
            type="checkbox"
            :checked="!!draft.add"
            :disabled="!!draft.update"
            @change="draft.add = draft.add ? undefined : []"
          />
          {{ t('custom_data.submissions') }}
        </label>
        <p v-if="draft.update">{{ t('custom_data.disable_edits') }}</p>
        <template v-if="draft.add">
          <PublicAccessFields
            v-model="draft.add"
            :title="t('custom_data.submit_fields')"
            :fields="fields"
          />
        </template>
        <p v-for="{ form, fields: required } in forms" :key="form">
          {{
            t('custom_data.form_fields', {
              form: t('custom_data.' + form),
              fields: required.join(', '),
            })
          }}
          <span
            v-if="required.some((field) => !draft.add?.includes(field))"
            class="warning"
          >
            {{ t('custom_data.form_warning') }}
          </span>
        </p>
      </section>
      <section>
        <label class="access-option">
          <input
            type="checkbox"
            :checked="!!draft.get"
            @change="draft.get = draft.get ? undefined : { by: '', fields: [] }"
          />
          {{ t('custom_data.lookups') }}
        </label>
        <template v-if="draft.get">
          <p class="warning">{{ t('custom_data.lookup_warning') }}</p>
          <label>
            {{ t('custom_data.lookup_by') }}
            <select v-model="draft.get.by">
              <option disabled value="">{{ t('custom_data.choose_field') }}</option>
              <option v-for="field in fields" :key="field">{{ field }}</option>
            </select>
          </label>
          <PublicAccessFields
            v-model="draft.get.fields"
            :title="t('custom_data.return_fields')"
            :fields="fields"
          />
        </template>
      </section>
      <section>
        <label class="access-option">
          <input
            type="checkbox"
            :checked="!!draft.update"
            :disabled="!!draft.add || !codes.length"
            @change="
              draft.update = draft.update ? undefined : { code_column: '', fields: [] }
            "
          />
          {{ t('custom_data.edits') }}
        </label>
        <p v-if="!codes.length">{{ t('custom_data.no_code_column') }}</p>
        <p v-else-if="draft.add">{{ t('custom_data.disable_submissions') }}</p>
        <template v-if="draft.update">
          <p>{{ t('custom_data.edit_help') }}</p>
          <label>
            {{ t('custom_data.code_column') }}
            <select v-model="draft.update.code_column">
              <option disabled value="">{{ t('custom_data.choose_field') }}</option>
              <option v-for="field in codes" :key="field">{{ field }}</option>
            </select>
          </label>
          <PublicAccessFields
            v-model="draft.update.fields"
            :title="t('custom_data.edit_fields')"
            :fields="fields"
          />
        </template>
      </section>
      <div class="summary" aria-live="polite">
        <strong>{{ t('custom_data.summary') }}</strong>
        <p v-if="incomplete">{{ t('custom_data.incomplete') }}</p>
        <p v-else-if="!draft.add && !draft.get && !draft.update">
          {{ t('custom_data.private') }}
        </p>
        <template v-else>
          <p v-if="draft.add">
            {{ t('custom_data.submit_summary', { fields: draft.add.join(', ') }) }}
          </p>
          <p v-if="draft.get">
            {{
              t('custom_data.lookup_summary', {
                by: draft.get.by,
                fields: draft.get.fields.join(', '),
              })
            }}
          </p>
          <p v-if="draft.update">
            {{
              t('custom_data.edit_summary', {
                code: draft.update.code_column,
                fields: draft.update.fields.join(', '),
              })
            }}
          </p>
        </template>
      </div>
      <p v-if="error" class="warning" role="alert">{{ error }}</p>
      <div class="modal-buttons">
        <PSButton
          :text="t('save')"
          :disabled="incomplete || saving"
          :animate="saving"
          @click="save"
        />
        <PSButton :text="t('cancel')" secondary @click="emit('cancel')" />
        <button
          v-if="draft.add || draft.get || draft.update"
          class="revoke"
          @click="draft = {}"
        >
          {{ t('custom_data.revoke') }}
        </button>
      </div>
    </fieldset>
  </Modal>
</template>

<script lang="ts" setup>
import { computed, ref, toRaw, watch } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import { useCustomDataApi } from '@pubstudio/frontend/data-access-api'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { Modal, PSButton } from '@pubstudio/frontend/ui-widgets'
import { parseApiError, toApiError } from '@pubstudio/frontend/util-api'
import {
  ICustomTableViewModel,
  IPublicTableAccess,
} from '@pubstudio/shared/type-api-site-custom-data'
import PublicAccessFields from './PublicAccessFields.vue'
import { linkedFormFields } from '../lib/public-access'

const props = defineProps<{ siteId: string; table: ICustomTableViewModel }>()
const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'saved', policy: IPublicTableAccess): void
}>()
const i18n = useI18n()
const { t } = i18n
const { site, apiSite } = useSiteSource()
const api = useCustomDataApi(props.siteId)
const saving = ref(false)
const error = ref<string>()
const draft = ref(structuredClone(toRaw(props.table.public_access)))
const forms = linkedFormFields(site.value.context.components, props.table.name)
const columns = Object.keys(props.table.columns).filter(
  (name) => name.toLowerCase() !== 'id',
)
const codes = columns.filter((name) => props.table.columns[name].default == null)
const fields = computed(() =>
  columns.filter((name) => name !== draft.value.update?.code_column),
)

watch(
  () => draft.value.update?.code_column,
  (code) => {
    const { get, update } = draft.value
    if (!code || !update) {
      return
    }
    update.fields = update.fields.filter((field) => field !== code)
    if (get) {
      if (get.by === code) {
        get.by = ''
      }
      get.fields = get.fields.filter((field) => field !== code)
    }
  },
)

const incomplete = computed(() => {
  const { add, get, update } = draft.value
  return (
    add?.length === 0 ||
    !!(get && (!get.by || !get.fields.length)) ||
    !!(update && (!update.code_column || !update.fields.length))
  )
})

const save = async () => {
  saving.value = true
  error.value = undefined
  try {
    await api.updateTable(apiSite, {
      old_name: props.table.name,
      public_access: draft.value,
    })
    emit('saved', draft.value)
  } catch (e) {
    const apiError = toApiError(e)
    error.value = apiError?.message || parseApiError(i18n, apiError)
  } finally {
    saving.value = false
  }
}
</script>

<style lang="postcss">
@import '@theme/css/mixins.postcss';

.public-access-modal {
  .modal-inner {
    width: 580px;
    max-width: 95%;
    max-height: 95%;
    overflow-y: auto;
    overflow-wrap: anywhere;
    @mixin text 15px;
  }
  .table-name {
    margin: 6px 0 16px;
    color: $grey-700;
  }
  fieldset {
    border: none;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  section {
    padding: 14px 0;
    border-top: 1px solid $grey-300;
  }
  label,
  .fields,
  .modal-buttons {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .access-option {
    @mixin title-medium 17px;
    width: fit-content;
  }
  input {
    @mixin size 17px;
    accent-color: $color-primary;
    margin: 0;
  }
  label,
  input,
  select,
  .revoke {
    cursor: pointer;
  }
  select {
    max-width: 100%;
    border: 1px solid $grey-300;
    border-radius: 4px;
    padding: 6px;
    font: inherit;
  }
  p,
  section > label:not(.access-option),
  .fields {
    margin: 8px 0 0;
    line-height: 1.4;
  }
  .fields {
    column-gap: 20px;
  }
  .summary {
    background: $blue-100;
    padding: 14px;
    border-radius: 4px;
  }
  input:disabled,
  .access-option:has(:disabled) {
    color: $grey-700;
    cursor: not-allowed;
  }
  .warning,
  .revoke {
    color: $color-red;
  }
  .revoke {
    margin-left: auto;
    background: none;
    border: none;
    @mixin text-medium 14px;
  }
}
</style>
