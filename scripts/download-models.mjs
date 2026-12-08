/**
 * 将 Kokoro / Supertonic / Whisper 资产预下载到 public/，供 Vite 同源托管。
 * 用法：npm run download:models [--whisper=base,small]
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = join(root, 'public')

const HF = (process.env.HF_ENDPOINT || 'https://hf-mirror.com').replace(/\/$/, '')

const KOKORO_REPO = 'onnx-community/Kokoro-82M-v1.1-zh-ONNX'
const SUPER_REPO = 'payam1394/traxlate-supertonic-3-q8ve'

const KOKORO_VOICES = ['zf_001', 'zf_002', 'zf_003', 'zm_009']

const WHISPER_REPOS = {
  tiny: {
    id: 'Xenova/whisper-tiny.en',
    onnx: [
      'onnx/encoder_model_quantized.onnx',
      'onnx/decoder_model_merged_quantized.onnx',
    ],
  },
  base: {
    id: 'Xenova/whisper-base.en',
    onnx: [
      'onnx/encoder_model_quantized.onnx',
      'onnx/decoder_model_merged_quantized.onnx',
    ],
  },
  small: {
    id: 'Xenova/whisper-small.en',
    onnx: [
      'onnx/encoder_model_quantized.onnx',
      'onnx/decoder_model_merged_quantized.onnx',
    ],
  },
}

const WHISPER_META = [
  'config.json',
  'generation_config.json',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'added_tokens.json',
  'normalizer.json',
  'merges.txt',
  'vocab.json',
  'special_tokens_map.json',
]

const KOKORO_META = [
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/model.onnx',
]

const SUPER_FILES = [
  'onnx/duration_predictor.onnx',
  'onnx/text_encoder.onnx',
  'onnx/vector_estimator.onnx',
  'onnx/vocoder.onnx',
  'onnx/tts.json',
  'onnx/unicode_indexer.json',
  'voice_styles/F1.json',
]

function parseArgs() {
  const extraWhisper = []
  for (const arg of process.argv.slice(2)) {
    const m = arg.match(/^--whisper=(.+)$/)
    if (m) extraWhisper.push(...m[1].split(',').map((s) => s.trim()))
  }
  const whisperKeys = new Set(['tiny', ...extraWhisper.filter((k) => k in WHISPER_REPOS)])
  return { whisperKeys: [...whisperKeys] }
}

function hfUrl(repo, file) {
  return `${HF}/${repo}/resolve/main/${file}`
}

async function downloadFile(url, dest) {
  mkdirSync(dirname(dest), { recursive: true })
  if (existsSync(dest)) {
    try {
      const head = await fetch(url, { method: 'HEAD' })
      const len = head.headers.get('content-length')
      if (len && statSync(dest).size === Number(len)) {
        console.log(`  跳过（已存在）${dest.replace(publicDir, 'public')}`)
        return
      }
    } catch {
      /* 继续全量下载 */
    }
  }

  console.log(`  下载 ${url}`)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  const body = res.body
  if (!body) throw new Error(`无 body: ${url}`)
  await pipeline(Readable.fromWeb(body), createWriteStream(dest))
}

async function downloadList(repo, files, destRoot) {
  for (const file of files) {
    const dest = join(destRoot, file)
    await downloadFile(hfUrl(repo, file), dest)
  }
}

async function main() {
  const { whisperKeys } = parseArgs()
  console.log('EnglishBuddy 模型预下载 → public/')
  console.log('（体积较大，仅首次或升级时需要）\n')

  const kokoroRoot = join(publicDir, 'models', ...KOKORO_REPO.split('/'))
  console.log('Kokoro ONNX + 分词器')
  await downloadList(KOKORO_REPO, KOKORO_META, kokoroRoot)

  console.log('Kokoro 音色 .bin')
  const voiceDir = join(publicDir, 'kokoro', 'voices')
  for (const id of KOKORO_VOICES) {
    await downloadFile(
      hfUrl(KOKORO_REPO, `voices/${id}.bin`),
      join(voiceDir, `${id}.bin`),
    )
  }

  console.log('Supertonic')
  const superRoot = join(publicDir, 'supertonic')
  for (const file of SUPER_FILES) {
    await downloadFile(hfUrl(SUPER_REPO, file), join(superRoot, file))
  }

  for (const key of whisperKeys) {
    const spec = WHISPER_REPOS[key]
    const destRoot = join(publicDir, 'models', ...spec.id.split('/'))
    console.log(`Whisper (${key}) → ${spec.id}`)
    await downloadList(spec.id, [...WHISPER_META, ...spec.onnx], destRoot)
  }

  console.log('\n完成。启动 npm run dev 后，Network 应仅见 127.0.0.1 同源 /models/、/kokoro/、/supertonic/、/onnxruntime-web/。')
  console.log('若缺文件，请设置 VITE_ALLOW_HF_REMOTE=true 作为临时回退（默认关闭）。')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
