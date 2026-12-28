<template>
  <div class="column-info">
    <STInput v-model="info.name" :label="t('name')" class="col-name" />
    <div class="col-checks">
      <Checkbox
        :item="{
          label: t('required'),
          checked: !!info.validators.Required,
        }"
        @checked="toggleValidator('Required')"
      />
      <Checkbox
        :item="{
          label: t('unique'),
          checked: !!info.validators.Unique,
        }"
        @checked="toggleValidator('Unique')"
      />
      <Checkbox
        :item="{
          label: t('email'),
          checked: !!info.validators.Email,
        }"
        @checked="toggleValidator('Email')"
      />
    </div>
    <STInput
      v-model="info.default"
      :isDisabled="readOnlyDefault"
      :label="t('default')"
      class="col-default"
    />
    <div class="col-input-wrap">
      <STInput
        v-if="info.validators.MinLength"
        v-model="info.validators.MinLength.parameter"
        :clearable="true"
        :label="t('custom_data.min_length')"
        type="number"
        @clear="toggleValidator('MinLength')"
      />
      <div v-else class="col-input-add" @click="toggleValidator('MinLength')">
        {{ `+ ${t('custom_data.min_length')}` }}
      </div>
    </div>
    <div class="col-input-wrap">
      <STInput
        v-if="info.validators.MaxLength"
        v-model="info.validators.MaxLength.parameter"
        :clearable="true"
        :label="t('custom_data.max_length')"
        type="number"
        @clear="toggleValidator('MaxLength')"
      />
      <div v-else class="col-input-add" @click="toggleValidator('MaxLength')">
        {{ `+ ${t('custom_data.max_length')}` }}
      </div>
    </div>
    <Minus v-if="showDelete" class="col-remove" @click="emit('remove')" />
  </div>
</template>

<script lang="ts" setup>
import { toRefs } from 'vue'
import { STInput } from '@samatech/vue-components'
import { useI18n } from 'petite-vue-i18n'
import { IEditTableColumn } from '../lib/i-edit-column'
import { Checkbox, Minus } from '@pubstudio/frontend/ui-widgets'
import { ICustomTableColumnRuleType } from '@pubstudio/shared/type-api-site-custom-data'

const props = defineProps<{
  info: IEditTableColumn
  showDelete: boolean
  readOnlyDefault?: boolean
}>()
const { info } = toRefs(props)
const emit = defineEmits<{
  (e: 'remove'): void
}>()

const { t } = useI18n()

const toggleValidator = (validator: ICustomTableColumnRuleType, param?: string) => {
  const edit = { rule_type: validator, parameter: param }
  if (info.value.validators[edit.rule_type]) {
    delete info.value.validators[edit.rule_type]
  } else {
    info.value.validators[edit.rule_type] = edit
  }
}
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

.column-info {
  display: grid;
  grid-template-columns: 40% repeat(2, minmax(0, 1fr));
  gap: 18px 12px;
  align-items: center;
  margin-top: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid $grey-300;
}

.col-checks {
  grid-column: span 2;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
}
.checkbox {
  margin: 0;
  :deep(.checkbox-text) {
    font-size: 13px;
    padding-top: 0;
  }
}
.col-input-add {
  @mixin title-bold 13px;
  color: $blue-500;
  cursor: pointer;
}
.col-remove {
  @mixin size 24px;
  justify-self: center;
  cursor: pointer;
}
</style>
