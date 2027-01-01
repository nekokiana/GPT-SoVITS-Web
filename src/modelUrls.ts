import { resolveModelUrls, type ModelUrls } from 'gpt-sovits-browser'

export function readUrls(env: Record<string, string | undefined>, base: string, fallback?: string): ModelUrls {
  const optional = (key: string) => env[key]?.trim() || undefined
  return resolveModelUrls({
    gpt: optional('VITE_GPT_MODEL_URL'),
    v2ProPlus: optional('VITE_SOVITS_V2PP_URL'),
    v5turbo: optional('VITE_SOVITS_V5T_URL'),
    runtime: optional('VITE_ORT_WASM_URL'),
    runtimeFallback: fallback,
  }, base)
}
