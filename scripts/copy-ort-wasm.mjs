import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'node_modules/onnxruntime-web/dist')
const destDir = join(root, 'public/onnxruntime-web')

if (!existsSync(srcDir)) {
  console.error('未找到 onnxruntime-web，请先 npm install')
  process.exit(1)
}

mkdirSync(destDir, { recursive: true })

let copied = 0
for (const name of readdirSync(srcDir)) {
  if (!name.startsWith('ort-wasm')) continue
  cpSync(join(srcDir, name), join(destDir, name))
  copied += 1
}

console.log(`已拷贝 ${copied} 个 ort-wasm 文件到 public/onnxruntime-web/`)
