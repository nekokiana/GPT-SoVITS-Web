<script setup lang="ts">
import { ChevronDown, Languages } from 'lucide-vue-next'
import { languages, type Language } from 'gpt-sovits-browser'

defineProps<{ label: string }>()
const language = defineModel<Language>({ required: true })
</script>

<template>
  <label class="language">
    <Languages :size="16" aria-hidden="true" />
    <span aria-hidden="true">{{ languages[language] }}</span>
    <ChevronDown :size="15" aria-hidden="true" />
    <select v-model="language" :aria-label="label">
      <option v-for="(name, key) in languages" :key :value="key">{{ name }}</option>
    </select>
  </label>
</template>

<style scoped>
.language {
  display: inline-flex;
  position: relative;
  align-items: center;
  gap: 7px;
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 0 10px;
  min-height: 35px;
  max-width: 100%;
  font-size: 13px;
  color: var(--text);
  background: white;
  white-space: nowrap;
  transition: background var(--ease), border-color var(--ease);
}
.language:hover { background: var(--surface); border-color: var(--muted) }
.language:focus-within { outline: 2px solid var(--primary); outline-offset: 2px }
.language:has(:disabled) { opacity: .55 }
.language span { overflow: hidden; text-overflow: ellipsis }
.language select { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer }
</style>
