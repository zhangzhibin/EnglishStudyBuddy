/** 跟读比对用：去标点、小写 */
export function normalizeSpokenWord(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z']/g, '')
    .replace(/^'+|'+$/g, '')
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  const row = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; j++) row[j] = j
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost)
      prev = tmp
    }
  }
  return row[b.length]
}

function fuzzyMatchToken(token: string, target: string): boolean {
  if (token === target) return true
  if (target.length < 3) return false
  const maxDist = target.length <= 5 ? 1 : 2
  return levenshtein(token, target) <= maxDist
}

/**
 * 识别文本是否匹配目标词（含轻度拼写容错）
 */
export function matchTargetWord(transcript: string, targetEn: string): boolean {
  const target = normalizeSpokenWord(targetEn)
  if (!target) return false

  const tokens = transcript
    .split(/\s+/)
    .map(normalizeSpokenWord)
    .filter(Boolean)

  if (tokens.some((t) => fuzzyMatchToken(t, target))) return true

  const compact = normalizeSpokenWord(transcript.replace(/\s+/g, ''))
  return fuzzyMatchToken(compact, target)
}
