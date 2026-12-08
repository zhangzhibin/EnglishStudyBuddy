/** 同源静态目录（Vite `public/` → 站点根路径） */
function publicUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const path = `${base.replace(/\/?$/, '/')}${relPath.replace(/^\//, '')}`
  if (typeof window === 'undefined') return path
  return new URL(path, window.location.href).href
}

/** Transformers.js 本地模型根，与 `public/models/` 对应 */
export function localModelsRoot(): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base.replace(/\/?$/, '/')}models/`
}

export const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.1-zh-ONNX' as const

export const KOKORO_VOICES = ['zf_001', 'zf_002', 'zf_003', 'zm_009'] as const

export function kokoroVoicesPath(): string {
  return publicUrl('kokoro/voices')
}

export function supertonicAssetBase(): string {
  return publicUrl('supertonic')
}

export function supertonicOnnxDir(): string {
  return `${supertonicAssetBase()}/onnx`
}

export function supertonicVoiceStyleUrl(voice: 'F1' = 'F1'): string {
  return `${supertonicAssetBase()}/voice_styles/${voice}.json`
}
