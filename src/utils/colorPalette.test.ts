import { describe, expect, it } from 'vitest'
import { VoiceType } from '../types/voice'
import { VOICE_COLORS } from './colorPalette'

function lin(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  const r = lin((n >> 16) & 255)
  const g = lin((n >> 8) & 255)
  const b = lin(n & 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastAgainstWhite(hex: string): number {
  const l = luminance(hex)
  return 1.05 / (l + 0.05)
}

describe('VOICE_COLORS', () => {
  it('keeps every voice color at WCAG AA contrast against white', () => {
    for (const type of Object.values(VoiceType)) {
      expect(contrastAgainstWhite(VOICE_COLORS[type]), type).toBeGreaterThanOrEqual(4.5)
    }
  })
})
