/**
 * 跟读语音识别（后续设置页可改）
 */
export const SPEECH_RECOG = {
  /** 是否启用浏览器识别 */
  enabled: true,
  lang: 'en-US',
  /** 识别成功后自动进入下一词 */
  autoAdvanceOnMatch: true,
  autoAdvanceDelayMs: 900,
  /** 单次聆听最长毫秒（超时结束） */
  listenTimeoutMs: 8000,
} as const
