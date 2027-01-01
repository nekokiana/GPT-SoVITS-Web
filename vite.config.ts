import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readUrls } from './src/modelUrls.ts'

const assets: Plugin = {
  name: 'gpt-sovits-assets',
  configurePreviewServer(server) {
    server.middlewares.use((request, _response, next) => {
      // Avoid re-compressing gigabytes of models on every local preview.
      if (/\.(?:onnx|pack|f32|wasm)(?:\?|$)/.test(request.url || '')) request.headers['accept-encoding'] = 'identity'
      next()
    })
  },
  generateBundle() {
    const require = createRequire(import.meta.url)
    const license = readFileSync(new URL('./LICENSE', import.meta.url), 'utf8')
    const worker = readFileSync(require.resolve('gpt-sovits-browser/THIRD_PARTY_NOTICES.txt'), 'utf8')
    this.emitFile({ type: 'asset', fileName: 'LICENSE.txt', source: license + '\n\n' + worker })
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const headers = process.env.GSV_ISOLATED === '1' ? {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
  } : undefined
  // Validate all overrides at build time. Only explicitly requested local
  // assets should cause a multi-GB public/models directory to be copied.
  const base = 'https://localhost/'
  const urls = readUrls(env, base)
  const copyPublicDir = Object.values(urls).some(url => url.startsWith(base))
  return {
    base: env.VITE_BASE_URL || './',
    plugins: [vue(), assets],
    build: {
      target: 'es2022', copyPublicDir, license: { fileName: 'licenses.md' },
      // The SDK includes the worker, ONNX loader and Japanese phonemizer.
      chunkSizeWarningLimit: 900,
      rolldownOptions: { output: { codeSplitting: { groups: [
        { name: 'speech', test: /node_modules[\\/]gpt-sovits-browser[\\/]/ },
      ] } } },
    },
    server: { host: '127.0.0.1', headers, watch: { ignored: ['**/.work/**'] } },
    preview: { host: '127.0.0.1', headers },
  }
})
