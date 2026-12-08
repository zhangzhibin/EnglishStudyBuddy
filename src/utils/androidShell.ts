export function isAndroidWebView(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidTts)
}
