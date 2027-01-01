<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{ label: string; min: number; max: number; step: number; suffix?: string }>()
const value = defineModel<number>({ required: true })
const id = useId()
const display = computed(() => props.step < 1 ? value.value.toFixed(2) : String(value.value))
const fill = computed(() => (value.value - props.min) / (props.max - props.min) * 100 + '%')

function adjust(event: Event) {
  const input = event.target as HTMLInputElement
  if (Number.isFinite(input.valueAsNumber)) {
    const steps = Math.round((input.valueAsNumber - props.min) / props.step)
    const next = props.min + steps * props.step
    value.value = +Math.min(props.max, Math.max(props.min, next)).toFixed(2)
  }
  input.value = display.value
}
</script>

<template>
  <div class="range-control">
    <div class="row">
      <label :for="id">{{ label }}</label>
      <div class="number-field">
        <input type="number" :aria-label="label + '数值'" :value="display" :min :max :step
          :inputmode="step < 1 ? 'decimal' : 'numeric'" @change="adjust"
          @keydown.enter="($event.target as HTMLInputElement).blur()" />
        <span v-if="suffix">{{ suffix }}</span>
      </div>
    </div>
    <input :id type="range" v-model.number="value" :min :max :step :style="{ '--fill': fill }"
      :aria-valuetext="display + (suffix || '')" />
  </div>
</template>

<style scoped>
.range-control { display: grid; gap: 3px; font-size: 14px }
.number-field {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--primary);
  background: var(--tint);
  border-radius: 7px;
  font-size: 13px;
  font-weight: 550;
  min-width: 51px;
  height: 26px;
  padding: 0 6px;
}
.number-field:focus-within { outline: 2px solid var(--primary); background: white }
.number-field input {
  font: inherit;
  font-variant-numeric: tabular-nums;
  color: inherit;
  padding: 0;
  width: 4.3ch;
  min-width: 0;
  appearance: textfield;
  text-align: center;
  background: transparent;
  border: 0;
  outline: none;
}
.number-field input::-webkit-inner-spin-button,
.number-field input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0 }
input[type=range] {
  width: 100%;
  height: 22px;
  padding: 0;
  margin: 0;
  border: 0;
  appearance: none;
  background: transparent;
  --track: linear-gradient(to right, var(--primary) var(--fill), #dce6e5 var(--fill));
  cursor: pointer;
}
input[type=range]::-webkit-slider-runnable-track { background: var(--track); height: 5px; border-radius: 6px }
input[type=range]::-moz-range-track { background: var(--track); height: 5px; border-radius: 6px }
input[type=range]::-webkit-slider-thumb {
  appearance: none;
  margin-top: -5.5px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: none;
  background: var(--primary);
  transition: box-shadow var(--ease);
}
input[type=range]::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 0;
  background: var(--primary);
  transition: box-shadow var(--ease);
}
input[type=range]:hover::-webkit-slider-thumb { box-shadow: 0 0 0 7px #006a631a }
input[type=range]:hover::-moz-range-thumb { box-shadow: 0 0 0 7px #006a631a }
input[type=range]:active::-webkit-slider-thumb { box-shadow: 0 0 0 10px #006a632a }
</style>
