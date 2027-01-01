<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { Download, Pause, Play } from 'lucide-vue-next'
import { encodeWav } from 'gpt-sovits-browser'

const props = defineProps<{ pcm: Float32Array; rate: number; wav?: Blob; label: string; download?: string }>()
const player = useTemplateRef('audio')
const url = ref('')
const playing = ref(false)
const failed = ref(false)
const current = ref(0)
const duration = computed(() => props.pcm.length / props.rate)
const percent = computed(() => Math.min(100, current.value / duration.value * 100))
const waveform = computed(() => {
  const data = props.pcm
  const count = 96
  const peaks = Array.from({ length: count }, (_, i) => {
    const end = Math.floor((i + 1) * data.length / count)
    let peak = 0
    for (let j = Math.floor(i * data.length / count); j < end; j++) peak = Math.max(peak, Math.abs(data[j]))
    return peak
  })
  const max = Math.max(1e-6, ...peaks)
  return peaks.map(p => 2 + 39 * Math.sqrt(p / max))
})
function clock(s: number) {
  const minutes = Math.floor(s / 60)
  return minutes + ':' + String(Math.floor(s % 60)).padStart(2, '0')
}
function seek(e: Event) {
  const time = (e.target as HTMLInputElement).valueAsNumber
  current.value = time
  if (player.value) player.value.currentTime = time
}
function toggle() {
  const element = player.value
  if (!element) return
  if (element.paused) {
    for (const other of document.querySelectorAll('audio')) if (other !== element) other.pause()
    element.play().catch(error => { if (error.name !== 'AbortError') failed.value = true })
  } else element.pause()
}
function clear() {
  player.value?.pause()
  if (url.value) URL.revokeObjectURL(url.value)
}
watch(() => [props.pcm, props.rate, props.wav], () => {
  clear()
  current.value = 0
  playing.value = failed.value = false
  url.value = URL.createObjectURL(props.wav ?? encodeWav(props.pcm, props.rate))
}, { immediate: true })
onBeforeUnmount(clear)
</script>

<template>
  <div class="player">
    <audio ref="audio" :src="url" preload="metadata" @play="playing = true" @pause="playing = false"
      @timeupdate="current = player?.currentTime || 0" @ended="current = 0" />
    <button class="round" :aria-label="(playing ? '暂停' : '播放') + label" @click="toggle">
      <Pause v-if="playing" :size="18" fill="currentColor" />
      <Play v-else :size="18" fill="currentColor" />
    </button>
    <div class="wave">
      <svg viewBox="0 0 384 44" preserveAspectRatio="none" aria-hidden="true">
        <rect v-for="(height, i) of waveform" :key="i" :x="i * 4" :y="22 - height / 2" width="2.4"
          :height rx="1.2" :fill="i * 100 < percent * waveform.length ? 'var(--primary)' : '#83afa9'" />
      </svg>
      <input type="range" :aria-label="label + '播放进度'" min="0" :max="duration" step="0.01"
        :aria-valuetext="clock(current)" :value="current" @input="seek" />
    </div>
    <span class="time">{{ playing || current ? clock(current) : duration.toFixed(2) + ' s' }}</span>
    <a v-if="download" class="action download" :href="url" :download aria-label="下载 WAV">
      <Download :size="17" /><span>下载 WAV</span>
    </a>
  </div>
  <p v-if="failed" class="error" role="alert">无法播放音频，请检查浏览器的声音权限。</p>
</template>

<style scoped>
.player { display: flex; width: 100%; align-items: center; gap: 14px; min-width: 0 }
.round {
  background: var(--primary);
  color: white;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  padding: 0;
  flex-shrink: 0;
}
.round:hover { background: var(--dark) }
.wave { position: relative; flex: 1; height: 44px; min-width: 35px }
.wave svg { width: 100%; height: 100% }
.wave input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; opacity: 0 }
.wave:focus-within { outline: 2px solid var(--primary); outline-offset: 4px; border-radius: 2px }
.time { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap }
@media (max-width: 600px) {
  .player { gap: 11px }
  .download span { display: none }
}
</style>
