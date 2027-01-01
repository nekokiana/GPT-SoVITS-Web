<script setup lang="ts">
import { computed, ref } from 'vue'
import { CircleAlert, CircleCheck, CircleStop, Clock3, LoaderCircle, TriangleAlert } from 'lucide-vue-next'
import type { RunState } from '../useInference'
import Modal from './Modal.vue'

const props = defineProps<{ status: RunState; warnings: string[]; idleLabel?: string }>()
const icons = { idle: Clock3, running: LoaderCircle, success: CircleCheck, stopped: CircleStop, error: CircleAlert }
const message = computed(() => props.status.kind === 'idle' && props.idleLabel || props.status.message)
const percent = computed(() => Math.floor(props.status.fraction * 100) + '%')
const showWarnings = ref(false)
</script>

<template>
  <div class="run-status">
    <div class="status">
      <div class="message" :class="status.kind" :role="status.kind === 'error' ? 'alert' : 'status'">
        <component :is="icons[status.kind]" :size="17" aria-hidden="true" />
        <span :title="message">{{ message }}</span>
      </div>
      <button v-if="warnings.length" class="warning" aria-label="查看任务提示" :title="warnings.join('\n')"
        @click="showWarnings = true">
        <TriangleAlert :size="16" /><span>{{ warnings.join(' · ') }}</span>
      </button>
      <span class="percent" aria-hidden="true">{{ percent }}</span>
    </div>
    <progress :value="status.fraction" max="1" aria-label="总进度" :aria-valuetext="percent" />
    <Modal v-model="showWarnings" title="任务提示">
      <template #icon><TriangleAlert /></template>
      <p v-for="warning of warnings" :key="warning">{{ warning }}</p>
    </Modal>
  </div>
</template>

<style scoped>
.run-status { container-type: inline-size; font-size: 13px; margin-top: 15px; color: var(--primary) }
.status, .message { display: flex; gap: 8px; align-items: flex-start; min-width: 0 }
.status { line-height: 1.6; height: 1lh; font-variant-numeric: tabular-nums }
.message { flex: 1; margin: 0; height: 100% }
.message span { min-width: 0; max-height: 100%; overflow: auto; overflow-wrap: anywhere }
.message svg { margin-top: 2px }
.idle, .stopped { color: var(--muted) }
.running svg { animation: spin 900ms linear infinite }
.warning { color: #865110; max-width: 42%; line-height: inherit; height: 1lh }
.warning span { overflow: hidden; text-overflow: ellipsis }
.warning:hover { text-decoration: underline }
p + p { margin-top: 10px }
.percent { min-width: 4.5ch; text-align: right; font-weight: 550 }
progress {
  appearance: none;
  display: block;
  width: 100%;
  height: 4px;
  border: 0;
  border-radius: 6px;
  margin-top: 9px;
  background: #dcebe9;
  accent-color: var(--primary);
}
progress::-webkit-progress-bar { background: #dcebe9; border-radius: 6px }
progress::-webkit-progress-value { background: var(--primary); border-radius: 6px }
progress::-moz-progress-bar { background: var(--primary); border-radius: 6px }
@container (max-width: 600px) {
  .warning { width: 24px }
  .warning span { display: none }
}
@container (max-width: 415px) {
  .status { height: 2lh }
  .message span { text-wrap: balance }
}
@keyframes spin { to { transform: rotate(360deg) } }
</style>
