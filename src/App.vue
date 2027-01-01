<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import {
  AlignLeft, AudioLines, Boxes, CircleHelp, Cpu, Headphones, Scissors, ShieldCheck, Square, Trash2,
} from 'lucide-vue-next'
import { defaults, splitText } from 'gpt-sovits-browser'
import { useInference } from './useInference'
import ReferenceInput, { type AudioFile } from './components/ReferenceInput.vue'
import LanguageSelect from './components/LanguageSelect.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import SplitTool from './components/SplitTool.vue'
import Modal from './components/Modal.vue'
import ModelManager from './components/ModelManager.vue'
import RunStatus from './components/RunStatus.vue'
import AudioPlayer from './components/AudioPlayer.vue'
import japaneseLicense from 'gpt-sovits-browser/openjtalk-LICENSE.txt?url&no-inline'
import './style.css'

const options = ref(defaults())
const build = import.meta.env.PROD
const base = import.meta.env.BASE_URL
const reference = shallowRef<AudioFile>()
const extra = shallowRef<AudioFile[]>([])
const prompt = ref('')
const text = ref('')
const lines = computed(() => splitText(text.value))
const filesPending = ref(false)
const showSplit = ref(false)
const showModels = ref(false)
const showHelp = ref(false)
const gpu = ref<boolean>()
const { busy, task, status, provider, warnings, result, cancel, start, fail, resetStatus, engine, directory, selectSource } = useInference()
const target = useTemplateRef('target')

onMounted(async () => {
  try {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
    gpu.value = !!adapter && !adapter.info?.isFallbackAdapter
  } catch { gpu.value = false }
})
const device = computed(() => {
  if (task.value === 'synthesize' && provider.value) return provider.value.backend === 'webgpu' ? 'WebGPU' : 'WASM · CPU'
  if (options.value.backend === 'wasm') return 'WASM · CPU'
  if (gpu.value === undefined) return '检测设备'
  if (gpu.value) return 'WebGPU 可用'
  return options.value.backend === 'webgpu' ? 'WebGPU 不可用' : 'WASM · CPU'
})

watch([text, prompt, () => options.value.version], resetStatus)

function synthesize() {
  if (busy.value || filesPending.value) return
  resetStatus()
  if (!reference.value) {
    fail('请上传或录制 3 至 10 秒的参考音频')
    return
  }
  if (options.value.version === 'v5turbo' && !prompt.value.trim()) {
    fail('使用 v5turbo 时请填写参考文本')
    document.getElementById('prompt')?.focus()
    return
  }
  if (!lines.value.length) {
    fail('请填写需要合成的文本')
    target.value?.focus()
    return
  }
  start(options.value, {
    prompt: prompt.value, text: text.value, reference: reference.value.audio,
    extra: options.value.version === 'v2ProPlus' ? extra.value.map(file => file.audio) : [],
  })
}
</script>

<template>
  <header class="topbar">
    <div class="shell row">
      <h1><img src="./icon.svg" alt="" width="37" height="37" />GPT-SoVITS<span>语音合成</span></h1>
      <nav class="actions" aria-label="工具">
        <button class="device" :title="provider?.device || '设置推理设备'" @click="showModels = true">
          <Cpu :size="16" />{{ device }}
        </button>
        <button class="action manage" aria-label="模型管理" @click="showModels = true">
          <Boxes :size="18" /><span>模型管理</span>
        </button>
        <button class="icon-button" aria-label="使用说明" title="使用说明" @click="showHelp = true">
          <CircleHelp :size="20" />
        </button>
      </nav>
    </div>
  </header>

  <main class="shell workspace">
    <div class="editor">
      <fieldset :disabled="busy">
        <ReferenceInput v-model="reference" v-model:extra="extra" v-model:prompt="prompt" :options :disabled="busy"
          @pending="filesPending = $event" @change="resetStatus" />
      </fieldset>

      <section class="panel target" aria-labelledby="target-title">
        <fieldset :disabled="busy">
          <div class="row panel-title">
            <h2 id="target-title"><AlignLeft />合成文本</h2>
            <div class="actions">
              <button class="action" @click="showSplit = true"><Scissors :size="16" />手动切分</button>
              <LanguageSelect v-model="options.targetLang" label="合成文本语种" />
            </div>
          </div>
          <div class="editor-box">
            <textarea id="target" ref="target" v-model="text" placeholder="输入需要合成的文本…"
              aria-labelledby="target-title" rows="5" @keydown.ctrl.enter.prevent="synthesize"
              @keydown.meta.enter.prevent="synthesize" />
            <div class="row metrics">
              <span>默认不切句，换行可分段</span>
              <div class="actions">
                <span>{{ lines.length }} 段 · {{ Array.from(text.trim()).length }} 字</span>
                <button v-if="text" class="icon-button" title="清空文本" aria-label="清空文本" @click="text = ''">
                  <Trash2 :size="15" />
                </button>
              </div>
            </div>
          </div>
        </fieldset>
        <RunStatus :status :warnings />
        <div class="row generate">
          <span class="privacy"><ShieldCheck :size="16" />音频和文本仅在本机处理<span>{{ directory ? '使用本地 ONNX' : '首次按需下载约 2 GB' }}</span></span>
          <button v-if="busy" class="primary stop" @click="cancel">
            <Square :size="15" fill="currentColor" />{{ task === 'prepare' ? '停止下载' : '停止合成' }}
          </button>
          <button v-else class="primary" :disabled="filesPending" title="Ctrl / ⌘ + Enter" @click="synthesize">
            <AudioLines :size="21" />合成语音
          </button>
        </div>
      </section>

      <section v-if="result" class="panel result" aria-labelledby="output-title">
        <div class="row panel-title">
          <h2 id="output-title"><Headphones />合成结果</h2>
          <span class="hint">{{ result.version }} · {{ result.sampleRate / 1000 }} kHz</span>
        </div>
        <AudioPlayer label="合成结果" :pcm="result.audio" :rate="result.sampleRate" :wav="result.wav"
          :download="'GPT-SoVITS-' + result.version + '-' + result.seed + '.wav'" />
        <div class="result-meta hint" role="status">
          <span>{{ result.backend === 'webgpu' ? 'WebGPU' : 'WASM' }} · 耗时 {{ result.seconds.toFixed(2) }} 秒</span>
          <span>种子 {{ result.seed }}</span>
          <span v-if="result.reused">已复用语义</span>
          <span v-if="result.cacheStats.total">DiT 缓存命中 {{ result.cacheStats.hits }} / {{ result.cacheStats.total }}</span>
        </div>
      </section>
    </div>
    <fieldset :disabled="busy || filesPending">
      <SettingsPanel v-model="options" :last-seed="result?.seed" />
    </fieldset>
  </main>

  <SplitTool v-model="showSplit" v-model:text="text" />
  <ModelManager v-model="showModels" :directory :select-source="selectSource" :engine :options :busy="busy || filesPending" :gpu="!!gpu" :downloading="task === 'prepare'"
    @prepare="start(options)" @stop="cancel" @clear="resetStatus()">
    <RunStatus v-if="showModels" :status :warnings idle-label="等待操作" />
  </ModelManager>
  <Modal v-model="showHelp" title="使用说明">
    <template #icon><CircleHelp /></template>
    <div class="guide">
      <h3>选择模型与推理设备</h3>
      <p>v2ProPlus 输出 32 kHz，可使用多段辅助音频融合音色。v5turbo 输出 48 kHz，需要参考文本，默认扩散 4 步。可在模型管理中选择 WebGPU 或 CPU。</p>
      <h3>准备参考音频</h3>
      <p>选择 3 至 10 秒的清晰单人录音，填写原话并指定语种。v2ProPlus 的参考文本留空时会使用无参考文本模式，请确保有权使用所选音频。</p>
      <h3>输入文本并合成</h3>
      <p>每行单独生成，按设置的停顿拼接。长文本可在手动切分中预览、复制或应用分段。按 Ctrl 或 ⌘ 加 Enter 开始合成。完成后可试听和下载 WAV。</p>
      <h3>本机处理与存储</h3>
      <p>可以在模型管理中选择本地 ONNX 根目录，刷新页面后需重新选择。在线模式首次使用会按需下载模型和词典，完整缓存两个版本约需 2.7 GB。模型保存在浏览器中，音频与文本不会上传。关闭或刷新网页前请先保存结果。</p>
      <div class="row guide-links">
        <div class="actions">
          <a class="action" :href="japaneseLicense" target="_blank" rel="noopener">Open JTalk 许可</a>
          <a v-if="build" class="action" :href="base + 'licenses.md'" download>依赖许可</a>
          <a v-if="build" class="action" :href="base + 'LICENSE.txt'" target="_blank" rel="noopener">项目许可</a>
        </div>
        <button class="primary small" @click="showHelp = false">知道了</button>
      </div>
    </div>
  </Modal>
</template>
