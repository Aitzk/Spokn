import { AudioLines, Keyboard, KeyRound, Shield, SlidersHorizontal } from 'lucide-react'

/** Settings sections, shown as sub-tabs under Settings in the sidebar. */
export const SETTINGS_SECTIONS = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'audio', label: 'Audio', icon: AudioLines },
  { id: 'dictation', label: 'Dictation', icon: Keyboard },
  { id: 'api', label: 'Groq API', icon: KeyRound },
  { id: 'privacy', label: 'Privacy', icon: Shield }
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id']

/** A request to scroll Settings to a section; `n` changes on every request. */
export interface SectionJump {
  id: SettingsSectionId
  n: number
}
