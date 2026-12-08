import { env } from '@huggingface/transformers'
import { localModelsRoot } from './localModels'
import { onnxWasmPublicBase } from './ortWasm'

let configured = false

/** Transformers.js：默认仅同源 /models/，避免运行时拉 Hugging Face */
export function configureTransformersEnv(): void {
  if (configured) return
  configured = true

  env.localModelPath = localModelsRoot()
  env.allowLocalModels = true
  env.allowRemoteModels = import.meta.env.VITE_ALLOW_HF_REMOTE === 'true'

  if (env.backends?.onnx?.wasm) {
    env.backends.onnx.wasm.wasmPaths = onnxWasmPublicBase()
  }
}
