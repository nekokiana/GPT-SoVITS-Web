<script setup lang="ts">
import type { Options } from 'gpt-sovits-browser'

const options = defineModel<Options>({ required: true })
const controls = [
  { key: 'ditFront', label: '前置层数 fn', min: -1, max: 21, step: 1 },
  { key: 'ditThreshold', label: '阈值 thr', min: 0, max: Infinity, step: 0.01 },
  { key: 'ditWarmup', label: '预热步数', min: 0, max: 32, step: 1 },
  { key: 'ditDownsample', label: '下采样倍数', min: 1, max: 1000, step: 1 },
] as const
function change(event: Event, field: typeof controls[number]) {
  const input = event.target as HTMLInputElement
  let next = input.valueAsNumber
  if (Number.isFinite(next)) {
    if (field.step === 1) next = Math.round(next)
    options.value[field.key] = Math.max(field.min, Math.min(field.max, next))
  }
  input.value = String(options.value[field.key])
}
</script>

<template>
  <div class="cache">
    <div class="row">
      <label for="cache-mode">DiT 缓存</label>
      <select id="cache-mode" v-model="options.ditCache" :disabled="options.steps < 16" @change="options.ditFront = -1">
        <option value="off">关闭</option>
        <option value="auto">自动 · F8</option>
        <option value="f4">F4</option>
        <option value="f8">F8</option>
        <option value="f16">F16</option>
      </select>
    </div>
    <p v-if="options.steps < 16" class="hint">仅在 16 或 32 步扩散时可用。</p>
    <template v-else-if="options.ditCache !== 'off'">
      <div class="controls">
        <label v-for="field in controls" :key="field.key">
          {{ field.label }}
          <input type="number" :min="field.min" :max="isFinite(field.max) ? field.max : undefined" :step="field.step"
            :value="options[field.key]" @change="change($event, field)"
            @keydown.enter="($event.target as HTMLInputElement).blur()" />
        </label>
      </div>
      <p class="hint">fn 为 −1 时跟随模式，0 表示禁用。预热后，前置层残差变化低于阈值时复用后续层的残差。提高阈值可能影响音质。</p>
    </template>
  </div>
</template>

<style scoped>
.cache { border-top: 1px solid var(--line); padding-top: 18px }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; margin: 11px 0 }
.controls label { min-width: 0; font-size: 13px }
.controls input { width: 100%; margin-top: 4px }
.hint { padding-top: 6px }
</style>
