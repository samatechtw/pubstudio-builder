<template>
  <thead>
    <tr>
      <th class="select-all-wrap">
        <Checkbox
          :item="{ checked: allSelected }"
          :disabled="disableSelect"
          class="select-all"
          @checked="emit('selectAll')"
        />
      </th>
      <th v-for="column in columns" :key="column.name" class="th">
        <div class="th-content">
          <span class="column-name"> {{ column.name }}</span>
          <!-- Only TEXT type currently allowed
          <InfoBubble
            class="column-type-info"
            placement="top"
            :message="column.data_type.toString()"
          />
          -->
          <Edit v-if="!disableSelect" class="edit" @click="emit('editColumn', column)" />
        </div>
      </th>
      <th class="action">
        <Trash
          v-if="someSelected"
          color="#b7436a"
          class="trash"
          @click="emit('deleteRows')"
        />
        <Plus v-else class="plus" @click="emit('addRow')" />
      </th>
    </tr>
  </thead>
</template>

<script lang="ts" setup>
import { Checkbox, Edit, Plus, Trash } from '@pubstudio/frontend/ui-widgets'
import { ICustomTableColumn } from '@pubstudio/shared/type-api-site-custom-data'

defineProps<{
  columns: ICustomTableColumn[]
  allSelected: boolean
  someSelected: boolean
  disableSelect: boolean
}>()
const emit = defineEmits<{
  (e: 'addRow'): void
  (e: 'deleteRows'): void
  (e: 'editColumn', column: ICustomTableColumn): void
  (e: 'selectAll'): void
}>()
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

th {
  @mixin text 15px;
  padding: 6px 16px;
  white-space: nowrap;
  color: $color-primary;
  background-color: $grey-200;
  width: v-bind(100 * (1 / columns.length) + '%');
  &:not(:first-child) {
    border-left: 1px solid $grey-300;
  }
}
th.select-all-wrap {
  width: 44px;
  padding: 12px 6px;
  cursor: pointer;
}
.select-all {
  @mixin size 22px;
  margin: 0 auto;
  :deep(.checkmark) {
    margin: 0 auto;
  }
}
.th-content {
  @mixin flex-row;
  align-items: center;
  padding: 6px 0;
}
.column-type-info {
  @mixin size 18px;
  margin: 2px 0 0 6px;
}
.plus {
  @mixin size 22px;
  cursor: pointer;
}
.trash {
  @mixin size 22px;
  cursor: pointer;
}
.edit {
  @mixin size 22px;
  margin-left: 6px;
  cursor: pointer;
}
</style>
