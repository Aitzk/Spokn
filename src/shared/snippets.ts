import type { SnippetInput } from './types'

/**
 * Snippet expansion: when a dictation contains a snippet's phrase ("my email"),
 * replace it with the snippet's text, exactly as the user wrote it.
 *
 * Matching ignores capitals and the punctuation/spacing between words, because
 * the cleanup step may turn "my email" into "My email," and still mean it.
 * Whole words only: "my emails" or "army email" do not match "my email".
 */

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Any single non-letter character except a line break (hyphen, dot, apostrophe, space...). */
const SEP = '[^\\p{L}\\p{N}\\n]'

/**
 * Regex source for a phrase. Words are separated by any run of non-letters, and
 * inside a word one optional separator may sit between letters, so the speech
 * model writing "e-mail", "e mail" or "E-Mail" still matches a trigger of "email".
 */
function phrasePattern(trigger: string): string | null {
  const words = trigger.match(/[\p{L}\p{N}]+/gu)
  if (!words) return null
  const word = (w: string) => [...w].map(escapeRegExp).join(`${SEP}?`)
  return words.map(word).join(`${SEP}+`)
}

export function applySnippets(text: string, snippets: SnippetInput[]): string {
  if (!text || snippets.length === 0) return text
  const usable = snippets
    .map((s) => ({ s, p: phrasePattern(s.trigger) }))
    .filter((u): u is { s: SnippetInput; p: string } => u.p !== null)
    // Longer phrases first, so "my work email" wins over "my email".
    .sort((a, b) => b.s.trigger.length - a.s.trigger.length)
  if (usable.length === 0) return text

  // The whole dictation is just the phrase: output only the snippet text,
  // without the capital letter or full stop the cleanup may have added.
  const bare = text.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
  for (const { s, p } of usable) {
    if (new RegExp(`^${p}$`, 'iu').test(bare)) return s.text
  }

  const re = new RegExp(usable.map((u) => `(?<![\\p{L}\\p{N}])(${u.p})(?![\\p{L}\\p{N}])`).join('|'), 'giu')
  return text.replace(re, (...args: unknown[]) => {
    const groups = args.slice(1, 1 + usable.length)
    const i = groups.findIndex((g) => g !== undefined)
    return i >= 0 ? usable[i].s.text : String(args[0])
  })
}
