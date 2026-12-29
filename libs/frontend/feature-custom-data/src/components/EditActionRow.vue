<template>
  <div class="edit-action">
    <div class="action-head">
      <div class="action-label">
        {{ label }}
      </div>
      <div class="delete-action" @click="emit('removeAction')">
        {{ t('delete') }}
      </div>
    </div>
    <div class="action-items">
      <STMultiselect
        :value="action.trigger"
        :options="triggers"
        :clearable="false"
        class="action-trigger"
        @select="selectTrigger($event?.value)"
      />
      <STMultiselect
        :value="action.event_type"
        :options="eventTypes"
        :clearable="false"
        class="action-type"
        @select="selectType($event?.value)"
      />
    </div>
    <div class="email-options">
      <div class="recipients-label">
        {{ t('recipients') }}
      </div>
      <EmailRecipients
        :recipients="recipients"
        :errorIndex="undefined"
        @addRecipient="addRecipient"
        @updateRecipient="updateRecipient($event)"
        @removeRecipient="removeRecipient"
      />
      <label>
        {{ t('custom_data.email_subject') }}
        <input
          v-model="action.options.subject"
          maxlength="200"
          @focus="activeField = subject"
          ref="subject"
        />
      </label>
      <label>
        {{ t('custom_data.email_body') }}
        <textarea
          v-model="action.options.body"
          maxlength="10000"
          rows="4"
          @focus="activeField = body"
          ref="body"
        />
      </label>
      <p>{{ t('custom_data.email_help') }}</p>
      <div class="email-columns">
        <button
          v-for="name in columns"
          :key="name"
          type="button"
          @click="insertColumn(name)"
        >
          {{ columnToken(name) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'petite-vue-i18n'
import { STMultiselect } from '@samatech/vue-components'
import {
  ICustomTableEvent,
  ICustomTableEventTrigger,
  ICustomTableEventType,
} from '@pubstudio/shared/type-api-site-custom-data'
import {
  IRecipientListItem,
  IUpdateRecipientListItem,
} from '../lib/i-recipient-list-item'
import EmailRecipients from './EmailRecipients.vue'
import { ref, watch } from 'vue'

interface IMultiselectOption {
  label: string
  value: string
}

const { t } = useI18n()

const { action } = defineProps<{
  action: ICustomTableEvent
  label: string
  columns: string[]
  triggers: IMultiselectOption[]
  eventTypes: IMultiselectOption[]
}>()

const emit = defineEmits<{
  (e: 'removeAction'): void
  (e: 'update:action', action: ICustomTableEvent): void
}>()

const subject = ref<HTMLInputElement>()
const body = ref<HTMLTextAreaElement>()
let activeField: HTMLInputElement | HTMLTextAreaElement | undefined

const columnToken = (name: string) => '${' + name + '}'

const insertColumn = (name: string) => {
  const field = activeField ?? body.value
  if (!field) {
    return
  }
  const token = columnToken(name)
  const start = field.selectionStart ?? 0
  const end = field.selectionEnd ?? start
  field.focus()
  if (field.value.length - (end - start) + token.length > field.maxLength) {
    return
  }
  field.setRangeText(token, start, end, 'end')
  field.dispatchEvent(new Event('input'))
}

// Key for email recipient list rendering
let recipientKey = 0
// Keep a separate copy of recipients to avoid list rerender
const recipients = ref<IRecipientListItem[]>([])

const addRecipient = () => {
  action.options.recipients.push('')
  recipients.value.push({ key: recipientKey++, email: '' })
}

const removeRecipient = (index: number) => {
  action.options.recipients.splice(index, 1)
  recipients.value.splice(index, 1)
}

const updateRecipient = (item: IUpdateRecipientListItem) => {
  action.options.recipients[item.index] = item.email
  recipients.value[item.index].email = item.email
}

const selectTrigger = (trigger: string | undefined) => {
  if (trigger) {
    emit('update:action', { ...action, trigger: trigger as ICustomTableEventTrigger })
  }
}

const selectType = (eventType: string | undefined) => {
  if (eventType) {
    emit('update:action', { ...action, event_type: eventType as ICustomTableEventType })
  }
}

watch(
  () => action.options,
  () => {
    recipients.value = action.options.recipients.map((email) => ({
      key: recipientKey++,
      email,
    }))
  },
  { immediate: true },
)
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

.edit-action {
  width: 100%;
  padding: 12px 0;
  border-bottom: 1px solid $grey-300;
}
.action-items {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 8px 0;
}
.st-multiselect.action-trigger {
  width: 120px;
  margin-right: 16px;
}
.st-multiselect.action-type {
  width: 130px;
}
.action-head {
  display: flex;
  align-items: center;
}
.action-label {
  @mixin h6;
  font-size: 16px;
}
.email-options {
  label {
    display: block;
    margin-top: 12px;
    @mixin title-bold 13px;
  }
  input,
  textarea {
    display: block;
    width: 100%;
    margin-top: 4px;
    padding: 8px;
    border: 1px solid $grey-300;
    border-radius: 4px;
    resize: vertical;
    @mixin text 14px;
  }
  p {
    margin: 8px 0;
    color: $grey-700;
    @mixin text 13px;
  }
}
.email-columns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  button {
    padding: 4px 8px;
    border: none;
    border-radius: 4px;
    background: $blue-100;
    color: $color-primary;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
}
.recipients-label {
  @mixin title-bold 13px;
  margin-top: 4px;
}
.delete-action {
  @mixin text-medium 14px;
  color: $color-red;
  cursor: pointer;
  margin-left: auto;
}
.remove-action {
  @mixin size 24px;
  margin-left: auto;
  cursor: pointer;
}
</style>
