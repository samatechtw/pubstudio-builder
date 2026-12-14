<script setup>
import { ref } from 'vue'

defineProps({ label: { type: String, default: 'Count' } })
const count = ref(0)
</script>

<template>
  <button class="embed-counter" type="button" @click="count++">
    {{ label }} {{ count }}
  </button>
</template>

<style scoped>
.embed-counter {
  font-weight: 600;
}
</style>
