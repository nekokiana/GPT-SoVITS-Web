<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Copy, Scissors } from 'lucide-vue-next'
import { cutModes, splitText, type CutMode } from 'gpt-sovits-browser'
import Modal from './Modal.vue'

const open = defineModel<boolean>({ required: true })
const text = defineModel<string>('text', { required: true })
const draft = ref('')
const mode = ref<CutMode>('none')
const status = ref('')
const lines = computed(() => splitText(draft.value, mode.value))
const preview = computed(() => mode.value === 'none' ? draft.value : lines.value.join('\n'))

watch(open, value => {
  if (value) {
    draft.value = text.value
    mode.value = 'none'
    status.value = ''
  }
})
watch([draft, mode], () => { status.value = '' })
async function copy() {
  try {
    await navigator.clipboard.writeText(preview.value)
    status.value = '已复制切分结果'
  } catch {
    status.value = '复制未成功，请选中预览内的文字手动复制'
  }
}
function apply() {
  text.value = preview.value
  open.value = false
}
</script>

<template>
  <Modal v-model="open" title="手动切分">
    <template #icon><Scissors /></template>
    <div class="split">
      <label for="draft">切分前文本</label>
      <textarea id="draft" v-model="draft" rows="4" placeholder="粘贴或输入要切分的文字" />
      <div class="row">
        <label for="mode">切分方式</label>
        <select id="mode" v-model="mode">
          <option v-for="(name, value) in cutModes" :key="value" :value>{{ name }}</option>
        </select>
      </div>
      <div class="row">
        <label for="preview">结果预览 · {{ lines.length }} 段</label>
        <button class="action" :disabled="!preview" @click="copy"><Copy :size="15" />复制</button>
      </div>
      <textarea id="preview" :value="preview" readonly rows="5" />
      <p class="hint" role="status">{{ status || '点击应用后替换合成文本，按换行逐段合成。' }}</p>
      <div class="actions end">
        <button class="action" @click="open = false">取消</button>
        <button class="primary small" :disabled="!preview" @click="apply"><Check :size="17" />应用切分</button>
      </div>
    </div>
  </Modal>
</template>

<style scoped>
.split { display: grid; gap: 12px }
textarea { resize: vertical; min-height: 80px; width: 100% }
#preview { background: var(--surface) }
select { max-width: 70% }
</style>
