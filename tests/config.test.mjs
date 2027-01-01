import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_MODEL_URLS } from 'gpt-sovits-browser'
import { readUrls } from '../src/modelUrls.ts'

const base = 'https://example.test/voice/'
test('an unconfigured WebUI uses the complete ModelScope defaults', () => {
  assert.deepEqual(readUrls({}, base), DEFAULT_MODEL_URLS)
  assert.deepEqual(readUrls({ VITE_GPT_MODEL_URL: '  ' }, base), DEFAULT_MODEL_URLS)
})

test('relative paths respect a subdirectory, and only specified assets change', () => {
  const result = readUrls({
    VITE_SOVITS_V2PP_URL: './static/voice.json', VITE_ORT_WASM_URL: '/runtime.wasm',
    VITE_SOVITS_V5T_URL: ' https://cdn.example.org/v5.json ',
  }, base, './assets/ort.wasm')
  assert.equal(result.gpt, DEFAULT_MODEL_URLS.gpt)
  assert.equal(result.v2ProPlus, base + 'static/voice.json')
  assert.equal(result.v5turbo, 'https://cdn.example.org/v5.json')
  assert.equal(result.runtime, 'https://example.test/runtime.wasm')
  assert.equal(result.runtimeFallback, base + 'assets/ort.wasm')
})

test('reject unsafe public URLs', () => {
  for (const key of ['VITE_GPT_MODEL_URL', 'VITE_SOVITS_V2PP_URL', 'VITE_SOVITS_V5T_URL', 'VITE_ORT_WASM_URL']) {
    for (const value of ['data:,test', 'file:///tmp/example', 'https://u:p@example.org/test']) {
      assert.throws(() => readUrls({ [key]: value }, base))
    }
  }
})
