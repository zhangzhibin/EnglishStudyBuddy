/** Android WebView 注入的 TTS 桥 */
export interface AndroidTtsBridge {
  speak: (text: string, lang: string) => void
  /** 原生 TextToSpeech 已就绪 */
  isReady?: () => boolean
  warmup?: () => void
}

declare global {
  interface Window {
    AndroidTts?: AndroidTtsBridge
    /** 由原生 TTS 播放结束时回调；false 表示未出声 */
    __onTtsDone?: (ok?: boolean) => void
  }
}

export {}
