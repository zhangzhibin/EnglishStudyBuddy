# 本地 Transformers.js 模型目录

由 `npm run download:models` 生成，与运行时 `env.localModelPath`（`/models/`）一致。

## 目录结构

```text
public/
  models/
    onnx-community/Kokoro-82M-v1.1-zh-ONNX/   # Kokoro fp32（config、tokenizer、onnx/model.onnx）
    Xenova/whisper-tiny.en/                   # 默认跟读 Whisper（q8 量化 ONNX + 分词器）
  kokoro/voices/                              # zf_001、zf_002、zf_003、zm_009.bin
  supertonic/
    onnx/                                     # 四个 ONNX + tts.json + unicode_indexer.json
    voice_styles/F1.json
  onnxruntime-web/                            # ORT WASM（postinstall 拷贝）
```

大体积 `.onnx` 默认不提交 Git；克隆后请先执行预下载脚本。
