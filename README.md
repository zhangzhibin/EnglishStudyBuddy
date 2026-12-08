# 单词跟读（EnglishBuddy / Word Shadow）

浏览器即可用的英语单词跟读练习：**领读四拍**（整词 → 逐字母 → 整词 → 中文）→ **跟读**。内置 2022 课标小学二级词汇（45 主题单元、583 个练习词条）。

## 领读声音（设置页可切换）

| 引擎 | 同人四拍 | 说明 |
|------|----------|------|
| **Kokoro（推荐）** | ✅ | `Kokoro-82M-v1.1-zh`，单一 `zf_`/ `zm_` 音色读中英混合 |
| **Supertonic** | ✅ | F1 女声，多语同一说话人；中文拍用 `ja` 标签（非 `na`） |
| Piper（旧） | ❌ | 英/中两套 Piper 模型，易「换人」 |
| 系统朗读 | 尽量同人 | 固定同一 Web Speech 声线 |

**模型默认走本机同源静态文件**（`public/`），运行时不再访问 Hugging Face。克隆仓库后请先预下载；ORT WASM 在 `postinstall` 拷到 `public/onnxruntime-web/`。

跟读默认 **Whisper**；设置见 `src/config/appDefaults.ts`。

### 预下载与目录（本地托管）

```bash
npm install          # 已包含 copy:ort-wasm
npm run download:models   # Kokoro fp32 + 四音色 + Supertonic + Whisper tiny（约 600MB+）
# 可选一并拉 base/small：npm run download:models -- --whisper=base,small
npm run dev
```

预下载默认走 **`hf-mirror.com`**（国内友好）。若要直连官方 Hub：

```bash
HF_ENDPOINT=https://huggingface.co npm run download:models
```

| 资源 | 同源路径 |
|------|----------|
| Kokoro 权重/分词器 | `/models/onnx-community/Kokoro-82M-v1.1-zh-ONNX/` |
| Kokoro 音色 | `/kokoro/voices/{zf_001,…}.bin` |
| Supertonic | `/supertonic/onnx/`、`/supertonic/voice_styles/F1.json` |
| Whisper | `/models/Xenova/whisper-tiny.en/` |
| ONNX Runtime WASM | `/onnxruntime-web/` |

运行时 `src/config/hfEnv.ts` 设置 `env.localModelPath='/models/'`、`allowRemoteModels=false`。若本地缺文件，可临时 `VITE_ALLOW_HF_REMOTE=true npm run dev` 回退 Hub（默认关闭）。

**验证无外网：** Chrome DevTools → Network → 过滤 `huggingface` / `cdn` → 清空后点「试听完整导读」与一次跟读，应只有 `127.0.0.1`（或你的 dev host）下的 `/models/`、`/kokoro/`、`/supertonic/`、`/onnxruntime-web/`。  
**说明：** `piper-legacy` 仍从 Piper 官方源下载到 OPFS；未预下载前请勿选该模式或需外网。

### Kokoro 与 @uzen/kokoro-js 文档对齐（自测）

此前听不清/「电台感」主要来自**用法偏离官方示例**，不是模型本身：

| 项目 | 错误用法 | 正确用法（本仓库） |
|------|----------|-------------------|
| `dtype` / `device` | webgpu 上用 `fp16`，或误用 `q8` | 恒 `fp32`；有 GPU 用 `webgpu`，失败再回退 `wasm`（见 README） |
| `generate({ speed })` | 把四拍 `LEAD_PLAYBACK`（0.72~0.9）塞进 `speed` | **`speed: 1`**；拍间停顿由 `BEAT_GAP_MS` 控制 |
| 播放 | 手拼 WAV、可能弄错采样率 | **`RawAudio.toBlob()`**（库内 24 kHz）+ Web Audio 解码 |
| `zf_*` 读英文 | 误以为整句只走中文 phonemizer | `G()` 会按段拆分：**纯拉丁段仍调 `Q(...,"a")` 英文 phonemizer**；整词小写 |
| 第二拍拼读 | 单字母送 `H.` 像缩写，听不清 | 单字母映射字母名（`h`→`aitch`、`l`→`ell`…），仍逐字独立 `generate` + `letterGapMs` |

**自测：** 先 `npm run download:models`，再设置 → **Kokoro** →「试听完整导读」。四拍清晰且 Network 无 `huggingface.co` 请求。  
**第二拍：** 预览词 `hello` 时应能听清 **Aitch · Ee · Ell · Ell · Oh**（字母名 + 仅字母拍放慢播放）。  
**可调（设置 → Kokoro 字母拍）：** 字母间隔默认 **680ms**；播放倍率 **0.82**（不改 `generate` speed）；增益 **1.1**；首尾静音垫 **75ms**。仍糊可试音色 **zf_002** 或把倍率降到 **0.75**、间隔拉到 **900ms**。  
**试听 26 个字母：** 设置 → **领读引擎**（与「试听完整导读」同一区）→ **「试听 26 个字母」**；跟当前所选引擎走（Kokoro 用字母名+字母拍参数；Piper/系统用大写单字母）。高亮 A–Z，可 **停止**；与完整导读互斥。

## 本地开发

```bash
npm install
npm run dev
```

**http://127.0.0.1:43123** — 点「开始练习」解锁音频；设置里可「试听完整导读」。

## Android 平板（WebView APK）

- **包名** `com.wordrepeat.shadow`。`npm run sync:android` **不会**把 Kokoro/Supertonic/Whisper 大模型打进 assets；领读请用 **Piper（需联网首下）** 或 **系统朗读**。
- **系统朗读**：仅在选择「系统朗读」时走原生 `TextToSpeech`；引擎未就绪会排队，失败不再假成功。
- **Piper 失败** 回退系统 TTS，不再走 WebView 内 `speechSynthesis`（平板常无声）。

```bash
npm run sync:android
cd android && ./gradlew assembleDebug
```

**平板验收：** ① 设置 → **系统朗读** → 试听导读 / 26 字母有声；② **Piper** + Wi‑Fi → 下载进度后四拍有声；③ 无声时到系统 **文字转语音** 启用 Google 语音与中英文包。
