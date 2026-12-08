/** 浏览器语音识别（DOM lib 未完整收录时用） */
export interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  onend: ((this: BrowserSpeechRecognition, ev: Event) => void) | null
  onerror: ((this: BrowserSpeechRecognition, ev: Event) => void) | null
  onresult: ((this: BrowserSpeechRecognition, ev: Event) => void) | null
  abort(): void
  start(): void
  stop(): void
}

export type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition

declare global {
  interface Window {
    SpeechRecognition?: BrowserSpeechRecognitionCtor
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor
  }
}

export {}
