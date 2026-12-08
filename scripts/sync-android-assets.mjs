import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const target = join(root, 'android/app/src/main/assets/www')

/** APK 不打包大模型；领读用 Piper（联网下）或系统 TTS */
function stripLeadModelsFromApkAssets(wwwRoot) {
  const modelsDir = join(wwwRoot, 'models')
  if (existsSync(modelsDir)) {
    for (const name of readdirSync(modelsDir)) {
      if (name === 'README.md') continue
      rmSync(join(modelsDir, name), { recursive: true, force: true })
    }
  }

  const superDir = join(wwwRoot, 'supertonic')
  if (existsSync(superDir)) {
    rmSync(superDir, { recursive: true, force: true })
    mkdirSync(superDir, { recursive: true })
  }

  const kokoroDir = join(wwwRoot, 'kokoro')
  if (existsSync(kokoroDir)) {
    rmSync(kokoroDir, { recursive: true, force: true })
  }
}

if (!existsSync(dist)) {
  console.error('请先执行 npm run build 生成 dist/')
  process.exit(1)
}

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
cpSync(dist, target, { recursive: true })
stripLeadModelsFromApkAssets(target)
console.log(`已同步 H5 到 ${target}（已剔除 Kokoro/Supertonic/Whisper 大模型）`)
