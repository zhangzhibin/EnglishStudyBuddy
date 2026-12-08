import { WASM_BASE } from '@mintplex-labs/piper-tts-web'
import { onnxWasmPublicBase } from './ortWasm'

export { onnxWasmPublicBase } from './ortWasm'

export function piperWasmPaths() {
  const onnxWasm = onnxWasmPublicBase()
  return {
    onnxWasm,
    piperData: `${WASM_BASE}.data`,
    piperWasm: `${WASM_BASE}.wasm`,
  }
}

let ortEnvPrepared = false

/** 在 Piper 建会话前配置 ORT：本地 wasm 路径，非隔离环境用单线程 */
export async function prepareOrtEnvForPiper(): Promise<void> {
  if (ortEnvPrepared) return
  const mod = await import('onnxruntime-web/wasm')
  const ort = mod.default ?? mod
  if (ort.env?.wasm) {
    ort.env.wasm.wasmPaths = onnxWasmPublicBase()
    if (typeof globalThis.crossOriginIsolated === 'boolean' && !globalThis.crossOriginIsolated) {
      ort.env.wasm.numThreads = 1
    }
  }
  ortEnvPrepared = true
}

export function resetOrtEnvPrepared(): void {
  ortEnvPrepared = false
}
