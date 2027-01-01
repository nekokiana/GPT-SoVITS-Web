import { computed, onUnmounted, ref, shallowRef } from 'vue'
import {
  createTTS, type Options, type Provider, type SynthesisResult, type TaskOptions, type Voice,
} from 'gpt-sovits-browser'
import localRuntime from 'gpt-sovits-browser/ort.wasm?url&no-inline'
import { readUrls } from './modelUrls'

export type RunState = {
  kind: 'idle' | 'running' | 'success' | 'stopped' | 'error'
  message: string
  fraction: number
}
type Job = { text: string; prompt: string; reference: Voice; extra: Voice[] }

export function useInference() {
  const modelUrls = readUrls({
    VITE_GPT_MODEL_URL: import.meta.env.VITE_GPT_MODEL_URL,
    VITE_SOVITS_V2PP_URL: import.meta.env.VITE_SOVITS_V2PP_URL,
    VITE_SOVITS_V5T_URL: import.meta.env.VITE_SOVITS_V5T_URL,
    VITE_ORT_WASM_URL: import.meta.env.VITE_ORT_WASM_URL,
  }, document.baseURI, localRuntime)
  const engine = shallowRef(createTTS({ modelUrls }))
  const directory = ref('')
  async function selectSource(options: Options, files?: File[]) {
    if (busy.value) return
    const next = files ? createTTS({ localFiles: files, modelUrls: { runtime: localRuntime } }) : createTTS({ modelUrls })
    let version = options.version
    if (files) {
      const has = (name: string) => files.some(f => f.webkitRelativePath.endsWith('/' + name + '/manifest.json'))
      if (!has(version)) version = version === 'v5turbo' ? 'v2ProPlus' : 'v5turbo'
      try { await next.inspect(version) } catch (error) { next.dispose(); throw error }
    }
    if (busy.value) { next.dispose(); return }
    engine.value.dispose()
    engine.value = next
    directory.value = files?.[0]?.webkitRelativePath.split('/')[0] ?? ''
    options.version = version
    provider.value = undefined
    resetStatus()
  }
  const task = ref<'prepare' | 'synthesize'>()
  const busy = computed(() => !!task.value)
  const status = ref<RunState>({ kind: 'idle', message: '等待合成', fraction: 0 })
  const provider = ref<Provider>()
  const warnings = ref<string[]>([])
  const result = shallowRef<SynthesisResult>()

  function resetStatus() {
    if (busy.value) return
    status.value = { kind: 'idle', message: '等待合成', fraction: 0 }
    warnings.value = []
  }

  function fail(message: string) {
    status.value = { kind: 'error', message, fraction: status.value.fraction }
  }

  const events: TaskOptions = {
    onProgress({ fraction, message }) {
      if (fraction < 1) status.value = { kind: 'running', message, fraction }
    },
    onProvider(device) { provider.value = device },
    onWarning(message) { warnings.value.push(message) },
  }

  async function start(options: Options, job?: Job) {
    if (busy.value) return
    resetStatus()
    task.value = job ? 'synthesize' : 'prepare'
    try {
      if (job) {
        provider.value = undefined
        const refFree = options.version === 'v2ProPlus' && options.refFree
        result.value = await engine.value.synthesize({ ...options, refFree, ...job, ...events })
        status.value = { kind: 'success', message: '合成完成，可在下方试听', fraction: 1 }
      } else {
        await engine.value.prepare({ version: options.version, ...events })
        status.value = { kind: 'success', message: options.version + ' 和共用模型已缓存并通过校验', fraction: 1 }
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        const message = job ? '已停止合成' : '已停止下载，已缓存的文件会保留'
        status.value = { kind: 'stopped', message, fraction: status.value.fraction }
      } else fail(error instanceof Error ? error.message : String(error))
    } finally { task.value = undefined }
  }

  onUnmounted(() => engine.value.dispose())
  return { engine, busy, task, status, provider, warnings, result, directory, selectSource, cancel: () => engine.value.cancel(), start, fail, resetStatus }
}
