<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { AudioLines, FileAudio2, FilePlus2, Mic, Square, Upload, X } from 'lucide-vue-next'
import { readVoice, type Options, type Voice } from 'gpt-sovits-browser'
import AudioPlayer from './AudioPlayer.vue'
import LanguageSelect from './LanguageSelect.vue'

export type AudioFile = { name: string; audio: Voice }
const props = defineProps<{ options: Options; disabled: boolean }>()
const reference = defineModel<AudioFile>()
const extra = defineModel<AudioFile[]>('extra', { required: true })
const prompt = defineModel<string>('prompt', { required: true })
const emit = defineEmits<{ pending: [value: boolean]; change: [] }>()
const pro = computed(() => props.options.version === 'v2ProPlus')
const free = computed(() => pro.value && props.options.refFree)
const primary = useTemplateRef('primary')
const additional = useTemplateRef('additional')
const dragging = ref(false)
const busy = ref(false)
const error = ref('')
const recording = ref(false)
const seconds = ref(0)
const accept = 'audio/*,.wav,.mp3,.flac,.ogg,.m4a,.opus,.webm'

function pending(state: boolean) {
  busy.value = state
  emit('pending', state)
}

async function select(files: File[], extrasOnly = false) {
  if (props.disabled || busy.value || !files.length) return
  emit('change')
  error.value = ''
  if (files.length > 1 && !pro.value) {
    error.value = 'v5turbo 仅支持一段参考音频'
    return
  }
  pending(true)
  const loaded: AudioFile[] = []
  try {
    for (const file of files) loaded.push({ name: file.name, audio: await readVoice(file) })
    if (!extrasOnly) reference.value = loaded.shift()
    if (loaded.length) extra.value = [...extra.value, ...loaded]
  } catch (e) {
    error.value = files[loaded.length].name + ' · ' + (e instanceof Error ? e.message : '读取失败')
  } finally { pending(false) }
}
function pick(event: Event, extrasOnly: boolean) {
  const input = event.target as HTMLInputElement
  select(Array.from(input.files ?? []), extrasOnly)
  input.value = ''
}
function drop(event: DragEvent) {
  dragging.value = false
  select(Array.from(event.dataTransfer?.files ?? []))
}
function remove() {
  reference.value = undefined
  error.value = ''
  emit('change')
}

let recorder: MediaRecorder | undefined
let timer: number | undefined
let disposed = false
function stop(discard = false) {
  window.clearInterval(timer)
  if (recorder && discard) recorder.onstop = null
  if (recorder && recorder.state !== 'inactive') {
    recorder.stop()
  }
  recorder?.stream.getTracks().forEach(track => track.stop())
  recorder = undefined
  recording.value = false
  if (discard) pending(false)
}

async function record() {
  if (props.disabled || busy.value) return
  pending(true)
  emit('change')
  error.value = ''
  let stream: MediaStream | undefined
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      throw new Error('此环境不支持录音，请用 HTTPS 或本机地址打开，或选择音频文件')
    }
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (disposed) {
      stream.getTracks().forEach(track => track.stop())
      return
    }
    const chunks: Blob[] = []
    const capture = recorder = new MediaRecorder(stream)
    capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
    capture.onstop = () => {
      stop(true)
      if (disposed) return
      const ext = capture.mimeType.includes('mp4') ? '.m4a' : capture.mimeType.includes('ogg') ? '.ogg' : '.webm'
      select([new File(chunks, '麦克风录音' + ext, { type: capture.mimeType })])
    }
    capture.onerror = () => {
      stop(true)
      error.value = '录音中断，请检查麦克风后重试'
    }
    capture.start()
    recording.value = true
    seconds.value = 0
    const started = performance.now()
    timer = window.setInterval(() => {
      seconds.value = (performance.now() - started) / 1000
      if (seconds.value >= 9.75) stop()
    }, 100)
  } catch (e) {
    stream?.getTracks().forEach(track => track.stop())
    stop(true)
    error.value = e instanceof DOMException ? '无法使用麦克风，请检查站点权限或选择音频文件' : String((e as Error).message)
  }
}
onBeforeUnmount(() => { disposed = true; stop(true) })
</script>

<template>
  <section class="panel reference" aria-labelledby="reference-title">
    <div class="row panel-title">
      <h2 id="reference-title"><AudioLines />参考音频</h2>
      <input ref="additional" type="file" multiple hidden :accept @change="pick($event, true)" />
      <button v-if="pro" class="action" :disabled="busy || disabled" @click="additional?.click()">
        <FilePlus2 :size="17" />添加辅助音频
      </button>
      <span v-else class="hint">3 至 10 秒 · 单人语音</span>
    </div>
    <div class="reference-grid">
      <input type="file" :accept ref="primary" hidden @change="pick($event, false)" />
      <div class="dropzone" :class="{ dragging, loaded: reference && !recording }"
        @dragover.prevent="dragging = !disabled && !busy" @dragleave.self="dragging = false" @drop.prevent="drop">
        <template v-if="recording">
          <div class="timer"><span class="rec-dot"></span> {{ seconds.toFixed(1) }} s</div>
          <span class="hint">请录制 3 至 10 秒清晰人声</span>
          <div class="actions">
            <button class="action" @click="stop(true)">取消</button>
            <button class="primary small" :disabled="seconds < 3.1" @click="stop()"><Square :size="14" />停止</button>
          </div>
        </template>
        <template v-else-if="reference">
          <div class="file-row">
            <FileAudio2 :size="19" /><strong :title="reference.name">{{ reference.name }}</strong>
            <button class="icon-button" aria-label="移除参考音频" :disabled="busy || disabled" @click="remove">
              <X :size="17" />
            </button>
          </div>
          <AudioPlayer :pcm="reference.audio.pcm32" :rate="32000" label="参考音频" />
          <div class="actions">
            <button class="action" :disabled="busy || disabled" @click="primary?.click()">
              <Upload :size="16" />更换音频
            </button>
            <button class="action" :disabled="busy || disabled" @click="record"><Mic :size="16" />录音</button>
          </div>
        </template>
        <template v-else>
          <button class="pick" :disabled="busy || disabled" @click="primary?.click()">
            <span class="upload-icon"><Upload :size="23" /></span>
            <span v-if="busy">正在准备音频…</span>
            <span v-else-if="dragging">松开以导入音频</span>
            <span v-else><b>点击上传</b> 或拖入音频</span>
            <span class="hint">3–10 秒 · WAV、MP3、FLAC 等</span>
          </button>
          <button class="record" :disabled="busy || disabled" @click="record"><Mic :size="16" />录音</button>
        </template>
      </div>
      <div class="transcript">
        <div class="row">
          <label for="prompt">参考文本</label>
          <LanguageSelect v-model="options.promptLang" label="参考音频语种" />
        </div>
        <textarea id="prompt" v-model="prompt" rows="3" :disabled="free" :required="!pro"
          :placeholder="free ? '本次将忽略参考文本' : pro ? '输入音频中说的话，可留空' : '请输入音频中说的话（必填）'" />
        <label v-if="pro" class="check"><input type="checkbox" v-model="options.refFree" />无参考文本模式</label>
        <span v-else class="hint">v5turbo 需要与音频一致的参考文本</span>
      </div>
    </div>
    <div v-if="extra.length && pro" class="extras">
      <p class="hint">音色由下方 {{ extra.length }} 段辅助音频平均融合，主音频用于提取语义。</p>
      <div v-for="(file, index) in extra" :key="index" class="file-row">
        <FileAudio2 :size="16" /><span :title="file.name">{{ file.name }}</span>
        <button class="icon-button" :aria-label="'移除 ' + file.name" :disabled="busy || disabled"
          @click="extra = extra.filter((_, i) => i !== index)"><X :size="16" /></button>
      </div>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
  </section>
</template>

<style scoped>
.reference-grid { display: grid; grid-template-columns: 1fr 1.08fr; gap: 23px }
.dropzone {
  border: 1.5px dashed #99bdb8;
  background: #f5faf9;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-width: 0;
  min-height: 190px;
  padding: 12px 17px;
  transition: border-color var(--ease), background var(--ease);
}
.dropzone.dragging { border-color: var(--primary); background: var(--tint) }
.dropzone.dragging * { pointer-events: none }
.dropzone.loaded { border-style: solid; justify-content: space-between; padding: 16px }
.pick { display: flex; flex-direction: column; gap: 5px; font-weight: 400; color: var(--text); width: 100% }
.pick b { color: var(--primary); font-weight: 600 }
.upload-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: #ddf1ed;
  color: var(--primary);
  margin-bottom: 4px;
  transition: transform var(--ease);
}
.pick:hover .upload-icon { transform: translateY(-2px) }
.record {
  border: 1px solid #ccdcd9;
  border-radius: 24px;
  background: white;
  color: var(--primary);
  padding: 5px 16px;
  font-size: 13px;
}
.record:hover { background: var(--tint) }
.transcript { display: flex; flex-direction: column; min-width: 0; gap: 12px }
.transcript .row label:first-child { font-weight: 550 }
.transcript textarea { flex: 1; min-height: 100px; width: 100% }
.file-row { display: flex; gap: 9px; align-items: center; width: 100%; color: var(--primary) }
.file-row span, .file-row strong { flex: 1; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; color: var(--text) }
.extras { margin-top: 16px; display: flex; flex-direction: column; gap: 5px; min-width: 0 }
.timer { font-size: 24px; font-variant-numeric: tabular-nums; display: flex; align-items: center; gap: 12px }
.rec-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--danger) }
@media (max-width: 680px) {
  .reference-grid { grid-template-columns: 1fr; gap: 16px }
  .dropzone { min-height: 174px }
  .transcript { gap: 10px }
}
</style>
