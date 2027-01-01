<script setup lang="ts">
import { useId, useTemplateRef, watch } from 'vue'
import { X } from 'lucide-vue-next'

const open = defineModel<boolean>({ required: true })
defineProps<{ title: string }>()
const dialog = useTemplateRef('element')
const id = useId()
watch(open, value => {
  if (value) dialog.value?.showModal()
  else dialog.value?.close()
}, { flush: 'post' })
</script>

<template>
  <dialog ref="element" :aria-labelledby="id" @close="open = false">
    <div class="modal-body">
      <div class="row panel-title">
        <h2 :id><slot name="icon" />{{ title }}</h2>
        <button class="icon-button" aria-label="关闭" @click="open = false"><X :size="20" /></button>
      </div>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  border-radius: 24px;
  max-height: calc(100dvh - 40px);
  border: 0;
  width: min(570px, 100% - 28px);
  margin: auto;
  padding: 0;
  color: var(--text);
  background: white;
  box-shadow: 0 18px 64px #0c323529;
  overscroll-behavior: contain;
}
dialog[open] { animation: enter 200ms cubic-bezier(.2,0,0,1) }
dialog::backdrop { background: #0c242860 }
.modal-body { padding: clamp(20px, 4vw, 30px) }
@keyframes enter { from { opacity: 0; transform: translateY(8px) scale(.985) } }
</style>
