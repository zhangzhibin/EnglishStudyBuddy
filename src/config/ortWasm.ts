/** 指向 Vite public/onnxruntime-web（自托管，避免 cdnjs 404） */
export function onnxWasmPublicBase(): string {
  const base = import.meta.env.BASE_URL || '/'
  const rel = `${base.replace(/\/?$/, '/') }onnxruntime-web/`
  if (typeof window === 'undefined') return rel
  return new URL(rel, window.location.href).href
}

export function kokoroVoicePublicBase(): string {
  const base = import.meta.env.BASE_URL || '/'
  const rel = `${base.replace(/\/?$/, '/') }kokoro/voices`
  if (typeof window === 'undefined') return rel
  return new URL(rel, window.location.href).href
}
