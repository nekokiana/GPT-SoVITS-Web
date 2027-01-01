<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Boxes, Download, FolderOpen, RefreshCw, Square, Trash2 } from 'lucide-vue-next'
import type { BundleStatus, Options, TTS } from 'gpt-sovits-browser'
import Modal from './Modal.vue'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ engine: TTS; directory: string; selectSource: (options: Options, files?: File[]) => Promise<void>; options: Options; busy: boolean; downloading: boolean; gpu: boolean }>()
const emit = defineEmits<{ prepare: []; stop: []; clear: [] }>()
const selecting = ref(false)
const picker = ref<HTMLInputElement>()
async function choose(input?: HTMLInputElement) {
  const files = input ? Array.from(input.files ?? []) : undefined
  if (input) input.value = ''
  if (files && !files.length) return
  refreshId++
  loading.value = false
  selecting.value = true
  confirm.value = false
  message.value = error.value = ''
  try {
    await props.selectSource(props.options, files)
    await refresh()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally { selecting.value = false }
}
const bundles = ref<BundleStatus[]>([])
const confirm = ref(false)
const clearing = ref(false)
const loading = ref(false)
const message = ref('')
const error = ref('')
const missing = computed(() => bundles.value.reduce((n, item) => n + item.bytes - item.stored, 0))
let refreshId = 0
function size(bytes: number) {
  if (bytes === 0) return '0 MB'
  return bytes < 1e9 ? Math.ceil(bytes / 1e6) + ' MB' : (bytes / 1e9).toFixed(2) + ' GB'
}
async function refresh() {
  const id = ++refreshId
  const version = props.options.version
  loading.value = true
  error.value = ''
  try {
    const result = await props.engine.inspect(version)
    if (id === refreshId) bundles.value = result
  } catch (e) {
    if (id !== refreshId) return
    bundles.value = []
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (id === refreshId) loading.value = false
  }
}
async function clear() {
  confirm.value = false
  clearing.value = true
  message.value = error.value = ''
  try {
    await props.engine.clearCache()
    emit('clear')
    message.value = '已清空两个版本的模型缓存'
    await refresh()
  } catch {
    error.value = '无法清空缓存，请检查站点存储权限，或关闭正在读写模型的其他标签页'
  } finally { clearing.value = false }
}
watch(open, visible => {
  if (visible) {
    bundles.value = []
    message.value = ''
    confirm.value = false
    loading.value = false
    error.value = ''
    if (props.directory) refresh()
  } else refreshId++
})
watch(() => props.downloading, (busy, wasBusy) => {
  if (busy) message.value = ''
  else if (open.value && wasBusy) refresh()
})
</script>

<template>
  <Modal v-model="open" title="模型管理">
    <template #icon><Boxes /></template>
    <div class="manager">
      <div class="row">
        <label for="backend">推理设备</label>
        <select id="backend" v-model="options.backend" :disabled="busy">
          <option value="auto">自动 · 优先 WebGPU</option>
          <option value="webgpu">WebGPU</option>
          <option value="wasm">CPU · WASM</option>
        </select>
      </div>
      <p class="hint">{{ gpu ? '已检测到硬件 WebGPU 适配器。' : '未检测到硬件 WebGPU，建议使用 WASM。' }}自动模式会在 GPU 推理失败时尝试 WASM。</p>
      <div class="row source">
        <strong>{{ directory ? '本地 · ' + directory : '在线模型' }}</strong>
        <input ref="picker" type="file" hidden webkitdirectory @change="choose(picker)" />
        <button class="action" :disabled="busy || clearing || selecting" @click="picker?.click()">
          <FolderOpen :size="17" />选择本地目录
        </button>
      </div>
      <p class="hint">选择含 gpt 和 v2ProPlus 或 v5turbo 的可信目录。文件仅在本机读取，刷新后需重新选择。</p>
      <button v-if="directory" class="action" :disabled="busy || selecting" @click="choose()">切回在线模型</button>
      <div class="row subhead">
        <h3>当前模型资源</h3>
        <button class="action" :disabled="busy || loading || clearing || selecting" @click="refresh"><RefreshCw :size="15" />{{ bundles.length || directory ? '刷新清单' : '读取在线清单' }}</button>
      </div>
      <div v-for="bundle in bundles" :key="bundle.version" class="bundle">
        <div class="row">
          <strong>{{ bundle.version === 'gpt' ? 'GPT 与共用资源' : 'SoVITS · ' + bundle.version }}</strong>
          <span>{{ size(bundle.stored) }} / {{ size(bundle.bytes) }}</span>
        </div>
        <div class="track"><div :style="{ width: (bundle.stored / bundle.bytes) * 100 + '%' }"></div></div>
      </div>
      <p v-if="loading" class="hint">正在读取清单…</p>
      <p v-if="directory" class="hint">已选择本地模型。合成时逐个校验文件，运行库随网页提供。</p>
      <p v-else class="hint">合成时按需下载。完整缓存包含全部语种词典与多音字模型，两个版本共用一份 GPT。缓存命中后仍会读取清单并校验本地文件。</p>
      <details v-if="!directory">
        <summary>构建时配置的清单地址</summary>
        <code>{{ engine.modelUrls.gpt }}</code>
        <code>{{ engine.modelUrls[options.version] }}</code>
      </details>
      <p v-if="message" class="hint" role="status">{{ message }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <slot />
      <template v-if="confirm">
        <p>清空本网页两个版本的模型缓存？下次合成会重新下载所需文件。</p>
        <div class="actions end">
          <button class="action" @click="confirm = false">取消</button>
          <button class="primary small danger-fill" @click="clear">确认清空</button>
        </div>
      </template>
      <div v-else-if="!directory" class="row footer">
        <button class="action muted" :disabled="busy || clearing" @click="confirm = true"><Trash2 :size="16" />清空缓存</button>
        <button v-if="downloading" class="primary small" @click="emit('stop')">
          <Square :size="15" />停止下载
        </button>
        <button v-else class="primary small" :disabled="busy || loading || clearing || selecting || !bundles.length" @click="emit('prepare')">
          <Download :size="17" />{{ !bundles.length ? '缓存当前模型' : missing ? '缓存当前模型 · ' + size(missing) : '校验缓存' }}
        </button>
      </div>
    </div>
  </Modal>
</template>

<style scoped>
.manager { display: grid; gap: 13px }
.source { flex-wrap: wrap; gap: 8px; font-size: 14px; overflow-wrap: anywhere }
.subhead { padding-top: 13px; border-top: 1px solid var(--line); margin-top: 5px }
.bundle .row { font-size: 13px; flex-wrap: wrap }
.bundle .row span { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums }
.track { margin-top: 7px; background: var(--tint); height: 5px; border-radius: 3px }
.track > div { height: 100%; background: var(--primary); border-radius: 3px }
details { font-size: 13px }
summary { color: var(--primary); cursor: pointer }
code { display: block; word-break: break-all; font-size: 12px; margin-top: 8px }
.footer { margin-top: 10px; flex-wrap: wrap; row-gap: 14px }
.danger-fill { background: var(--danger) }
select { max-width: 74% }
</style>
