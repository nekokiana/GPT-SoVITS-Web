<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ChevronDown, Dices, RotateCcw, SlidersHorizontal } from 'lucide-vue-next'
import { defaults, versions, type Options } from 'gpt-sovits-browser'
import RangeControl from './RangeControl.vue'
import CacheSettings from './CacheSettings.vue'

const options = defineModel<Options>({ required: true })
defineProps<{ lastSeed?: number }>()
const advanced = ref(false)
const turbo = computed(() => options.value.version === 'v5turbo')

function reset() {
  const { version, backend, promptLang, targetLang, refFree } = options.value
  options.value = { ...defaults(), version, backend, promptLang, targetLang, refFree }
}
function setSeed(event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.valueAsNumber
  options.value.seed = Number.isInteger(value) && value >= 0 && value <= 4294967295 ? value : -1
  input.value = String(options.value.seed)
}
</script>

<template>
  <aside class="panel settings" aria-labelledby="settings-title">
    <div class="row panel-title">
      <h2 id="settings-title"><SlidersHorizontal />推理设置</h2>
      <button class="action muted" @click="reset"><RotateCcw :size="15" />恢复默认</button>
    </div>
    <div class="model-picker">
      <div class="row">
        <span id="model-label">模型版本</span>
        <span class="hint">{{ turbo ? '48' : '32' }} kHz</span>
      </div>
      <div class="segments" role="radiogroup" aria-labelledby="model-label">
        <label v-for="(name, key) in versions" :key>
          <input type="radio" name="version" v-model="options.version" :value="key" />
          <Check v-if="options.version === key" :size="16" />
          {{ name }}
        </label>
      </div>
    </div>

    <div class="ranges">
      <RangeControl label="语速" v-model="options.speed" :min="0.6" :max="1.65" :step="0.05" suffix="×" />
      <RangeControl label="段间停顿" v-model="options.pause" :min="0.01" :max="1" :step="0.01" suffix="s" />
    </div>
    <div class="ranges group">
      <h3>GPT 采样</h3>
      <RangeControl label="Top K" v-model="options.topK" :min="1" :max="100" :step="1" />
      <RangeControl label="Top P" v-model="options.topP" :min="0" :max="1" :step="0.05" />
      <RangeControl label="温度" v-model="options.temperature" :min="0" :max="1" :step="0.05" />
    </div>
    <div v-if="turbo" class="ranges group">
      <div>
        <div class="row">
          <h3 id="sampling-steps">扩散步数</h3>
          <div class="segments" role="radiogroup" aria-labelledby="sampling-steps" aria-describedby="steps-hint">
            <label v-for="n in [4, 8, 16, 32]" :key="n">
              <input type="radio" name="steps" v-model="options.steps" :value="n" />{{ n }}
            </label>
          </div>
        </div>
        <p id="steps-hint" class="hint">步数较少时可能出现电音，可尝试增加步数。</p>
      </div>
      <RangeControl label="CFG" v-model="options.cfg" :min="0" :max="2" :step="0.05" />
    </div>
    <div class="group expand">
      <button class="row" :aria-expanded="advanced" aria-controls="advanced" @click="advanced = !advanced">
        高级设置 <ChevronDown :size="18" class="arrow" />
      </button>
      <div id="advanced" v-show="advanced" class="ranges">
        <RangeControl label="重复惩罚" v-model="options.repetition" :min="0" :max="2" :step="0.05" />
        <div>
          <div class="row">
            <label for="seed">随机种子</label>
            <button class="action" title="每次合成使用新种子" @click="options.seed = -1">
              <Dices :size="16" />随机
            </button>
          </div>
          <input id="seed" type="number" min="-1" max="4294967295" step="1" :value="options.seed"
            @change="setSeed" @keydown.enter="($event.target as HTMLInputElement).blur()" />
          <div class="row">
            <span class="hint">−1 表示每次随机</span>
            <button v-if="lastSeed !== undefined" class="action" @click="options.seed = lastSeed">用上次种子</button>
          </div>
        </div>
        <div>
          <label class="check"><input type="checkbox" v-model="options.freeze" />复用上次语义</label>
          <p class="hint">保留相同文本的语义，便于调整语速或音色。</p>
        </div>
        <div>
          <label class="check"><input type="checkbox" v-model="options.useG2pw" />中文多音字消歧（G2PW）</label>
          <p class="hint">按需下载约 635 MB，关闭时使用本地拼音词典。</p>
        </div>
        <CacheSettings v-if="turbo" v-model="options" />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.settings { padding-bottom: 13px }
.model-picker { margin-bottom: 21px }
.model-picker .row { margin-bottom: 10px; font-weight: 500 }
.model-picker .segments { height: 42px }
.ranges { display: grid; gap: 16px }
.group { margin-top: 19px; border-top: 1px solid var(--line); padding-top: 20px }
.group h3 { color: var(--muted); font-size: 13px; font-weight: 550 }
#steps-hint { margin-top: 7px }
.expand { padding-top: 5px }
.expand > button { width: 100%; padding: 12px 0; font-weight: 500 }
.expand > button:hover { color: var(--primary) }
.expand .ranges { padding: 12px 0 11px }
.expand .hint { margin-top: 5px }
.expand p { padding-left: 27px }
#seed { width: 100%; margin: 5px 0 }
.arrow { transition: transform var(--ease) }
[aria-expanded=true] .arrow { transform: rotate(180deg) }
@media (min-width: 931px) and (min-height: 796px) {
  .model-picker { margin-bottom: 28px }
  .ranges { gap: 21px }
  .group { margin-top: 23px }
  .settings { padding-bottom: 21px }
}
@media (min-width: 931px) and (max-height: 795px) {
  .ranges { gap: 13px }
  .group { margin-top: 16px }
  .settings { padding-bottom: 11px }
}
</style>
