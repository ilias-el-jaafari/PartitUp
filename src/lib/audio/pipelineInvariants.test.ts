import { describe, expect, it } from 'vitest'
import { midiFromNotes } from './midiChannels'
import { checkMidiNotePairs, checkSustainReleased, checkTempoMap } from './pipelineInvariants'
import { inspectMidi } from './midiInspect'
import { NO_METRONOME, PRINTED_METRONOME } from '../../../tests/fixtures/regression/scores'

function midiWithSustain(): string {
  const body = [0x00, 0xb0, 64, 127, 0x00, 0x90, 60, 90, 0x83, 0x60, 0x80, 60, 0x00, 0x00, 0xff, 0x2f, 0x00]
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0]
  const trackHead = [0x4d, 0x54, 0x72, 0x6b, (body.length >>> 24) & 0xff, (body.length >>> 16) & 0xff, (body.length >>> 8) & 0xff, body.length & 0xff]
  const bytes = new Uint8Array([...header, ...trackHead, ...body])
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

describe('pipeline invariants', () => {
  it('accepts a MIDI whose every note-on is released', () => {
    const midi = midiFromNotes(480, [{ tick: 0, pitch: 60, channel: 0, duration: 480 }])
    expect(checkMidiNotePairs(midi).ok).toBe(true)
  })

  it('flags a leftover sustain pedal', () => {
    expect(checkSustainReleased(midiWithSustain()).ok).toBe(false)
    expect(inspectMidi(midiWithSustain())?.controls.some((event) => event.controller === 64)).toBe(true)
  })

  it('reads the printed metronome and the default tempo from MusicXML', () => {
    const midi = midiFromNotes(480, [{ tick: 0, pitch: 60, channel: 0, duration: 480 }])
    expect(checkTempoMap(NO_METRONOME, midi).ok).toBe(true)
    expect(checkTempoMap(PRINTED_METRONOME, midi).ok).toBe(false)
  })
})
