<template>
  <p>{{ title }}</p>
  <div class="fields" role="group" :aria-label="title">
    <label v-for="field in fields" :key="field">
      <input v-model="selected" type="checkbox" :value="field" />
      {{ field }}
    </label>
  </div>
</template>

<script lang="ts" setup>
defineProps<{ title: string; fields: string[] }>()
const selected = defineModel<string[]>({ required: true })
</script>
