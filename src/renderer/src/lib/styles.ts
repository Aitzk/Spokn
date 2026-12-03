import type { WritingStyle } from '../../../shared/types'

export const STYLE_OPTIONS: Array<{ value: WritingStyle; label: string }> = [
  { value: 'polished', label: 'Polished' },
  { value: 'casual', label: 'Casual' },
  { value: 'raw', label: 'Raw' }
]

export const STYLE_HINTS: Record<WritingStyle, string> = {
  polished: 'Capitals, punctuation and clean grammar. Good for email and docs.',
  casual: 'Capital at the start, no commas or periods. Like texting',
  raw: 'just your words exactly as spoken no capitals no punctuation no cleanup um and all'
}
