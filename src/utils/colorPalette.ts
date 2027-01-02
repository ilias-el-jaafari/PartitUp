import { VoiceType } from '../types/voice'

/** Voice colors darkened so white text and notes on white both meet WCAG AA. */
export const VOICE_COLORS: Record<VoiceType, string> = {
  [VoiceType.SOPRANO_1]: '#df2e1b',
  [VoiceType.SOPRANO_2]: '#b25e14',
  [VoiceType.CONTRALTO_1]: '#8d7208',
  [VoiceType.CONTRALTO_2]: '#1e854a',
  [VoiceType.TENOR_1]: '#207ab7',
  [VoiceType.TENOR_2]: '#9b59b6',
  [VoiceType.BAJO_1]: '#12826c',
  [VoiceType.BAJO_2]: '#34495e',
  [VoiceType.UNASSIGNED]: '#667879',
}

/** Non-selected (solo-dimmed) notes: still readable on white, quieter than the active voice. */
export const DIMMED_VOICE_COLOR = '#6b7280'
export const DIMMED_VOICE_OPACITY = 0.45
export const MUTED_VOICE_OPACITY = 0.4
export const UNMAPPED_STAFF_COLOR = '#9ca3af'
export const UNMAPPED_STAFF_OPACITY = 0.55

export function getVoiceColor(type: VoiceType): string {
  return VOICE_COLORS[type] ?? VOICE_COLORS[VoiceType.UNASSIGNED]
}
