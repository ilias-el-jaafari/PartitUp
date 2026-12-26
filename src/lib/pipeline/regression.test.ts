import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  CLEAN_SATB,
  DANGLING_TIE,
  DOTTED_HALF_METRONOME,
  NO_METRONOME,
  ORGAN_WITH_LYRICS,
  PIANO_WITH_LYRICS,
  PRINTED_METRONOME,
  REGRESSION_SCORES,
  STUCK_PEDAL,
  TWO_SUNG_LAYERS,
  UNDOTTED_HALF_34,
} from '../../../tests/fixtures/regression/scores'
import { evaluatePipeline, findingsOk, formatFindings } from '../audio/pipelineInvariants'
import { inspectMidi } from '../audio/midiInspect'
import { diagnoseScore } from '../audio/diagnoseScore'
import { preparePlaybackMidi, playbackBytes } from '../audio/playbackMidi'
import { AUDIBLE_OUTPUTS, connectAudibleOutputs } from '../audio/synthesizer'
import { resolveNoteVoices } from '../musicxml/noteVoices'
import { analyzeVoices } from '../musicxml/voiceIdentifier'
import { preparePracticeXml, runChoirPipeline } from './runChoirPipeline'
import { inspectMeasureFill } from '../musicxml/measureFill'
import { expectedQuarterBpm } from '../musicxml/printedTempo'

async function assertPipeline(xml: string) {
  const snapshot = await runChoirPipeline(xml)
  const findings = evaluatePipeline(snapshot)
  expect(findingsOk(findings), formatFindings(findings)).toBe(true)
  return snapshot
}

describe('audio pipeline regression', () => {
  it('keeps a clean SATB readable: paired notes, four voices, default tempo', async () => {
    const snapshot = await assertPipeline(CLEAN_SATB)
    expect(snapshot.voiceCount).toBe(4)
    expect(inspectMidi(snapshot.midiBase64)?.tempos[0]?.bpm).toBe(120)
  })

  it('strips a damper that never lifts and keeps rests silent', async () => {
    const snapshot = await assertPipeline(STUCK_PEDAL)
    const midi = inspectMidi(snapshot.midiBase64)
    expect(midi?.controls.filter((event) => event.controller === 64 || event.controller === 66)).toEqual([])
    const ons = midi?.notes.filter((note) => note.kind === 'on') ?? []
    expect(ons).toHaveLength(2)
    expect(ons[1]?.tick).toBeGreaterThan((ons[0]?.tick ?? 0) + (midi?.ppq ?? 0))
  })

  it('does not let a dangling tie ring through a rest bar', async () => {
    const snapshot = await assertPipeline(DANGLING_TIE)
    const midi = inspectMidi(snapshot.midiBase64)
    const ons = midi?.notes.filter((note) => note.kind === 'on') ?? []
    const offs = midi?.notes.filter((note) => note.kind === 'off') ?? []
    expect(ons).toHaveLength(2)
    expect(offs[0]?.tick).toBeLessThan(3 * (midi?.ppq ?? 0))
    expect(ons[1]?.tick).toBeGreaterThanOrEqual(6 * (midi?.ppq ?? 0))
  })

  it('fills an undotted half in 3/4 so the next bar does not start early', async () => {
    expect(inspectMeasureFill(UNDOTTED_HALF_34).length).toBeGreaterThan(0)
    const snapshot = await assertPipeline(UNDOTTED_HALF_34)
    expect(inspectMeasureFill(snapshot.practiceXml)).toEqual([])
    const midi = inspectMidi(snapshot.midiBase64)
    const alto = midi?.notes.filter((note) => note.kind === 'on' && note.pitch === 67) ?? []
    const altoOff = midi?.notes.filter((note) => note.kind === 'off' && note.pitch === 67) ?? []
    expect(alto[0]?.tick).toBe(0)
    expect((altoOff[0]?.tick ?? 0) - (alto[0]?.tick ?? 0)).toBeGreaterThanOrEqual(3 * (midi?.ppq ?? 120) - 2)
  })

  it('keeps a sung line filed under Piano or Organ and drops the silent bass staff', async () => {
    const piano = await assertPipeline(PIANO_WITH_LYRICS)
    expect(piano.voiceCount).toBe(2)
    expect(piano.practiceXml).toContain('leur')
    expect(piano.practiceXml).not.toContain('<octave>3</octave>')

    const organ = await assertPipeline(ORGAN_WITH_LYRICS)
    expect(organ.voiceCount).toBe(2)
    expect(analyzeVoices(organ.practiceXml).voices).toHaveLength(2)
  })

  it('keeps two sung layers on one staff as two voices', async () => {
    const snapshot = await assertPipeline(TWO_SUNG_LAYERS)
    expect(snapshot.voiceCount).toBe(2)
    const mapped = resolveNoteVoices(snapshot.mei, analyzeVoices(snapshot.practiceXml).voices)
    expect(Object.keys(mapped).length).toBeGreaterThan(0)
  })

  it('honors the printed metronome and ignores a later junk tempo', async () => {
    expect(expectedQuarterBpm(PRINTED_METRONOME)).toBe(96)
    const snapshot = await assertPipeline(PRINTED_METRONOME)
    expect(inspectMidi(snapshot.midiBase64)?.tempos.map((item) => item.bpm)).toEqual([96])
  })

  it('converts a dotted-half metronome to quarter-note BPM', async () => {
    expect(expectedQuarterBpm(DOTTED_HALF_METRONOME)).toBe(180)
    const snapshot = await assertPipeline(DOTTED_HALF_METRONOME)
    expect(inspectMidi(snapshot.midiBase64)?.tempos[0]?.bpm).toBe(180)
  })

  it('uses a steady default tempo when nothing is printed', async () => {
    const snapshot = await assertPipeline(NO_METRONOME)
    expect(preparePracticeXml(NO_METRONOME)).toContain('tempo="120"')
    expect(inspectMidi(snapshot.midiBase64)?.tempos[0]?.bpm).toBe(120)
  })

  it('feeds play and WAV the same prepared MIDI bytes', async () => {
    const snapshot = await runChoirPipeline(CLEAN_SATB)
    expect(snapshot.playMidiBase64).toBe(snapshot.wavMidiBase64)
    expect(playbackBytes(snapshot.midiBase64)).toEqual(playbackBytes(preparePlaybackMidi(snapshot.midiBase64)))
  })

  it('sums every synth output so live play matches the WAV mix', () => {
    const connected: number[] = []
    const node = {
      numberOfOutputs: 17,
      connect(_dest: unknown, output?: number) {
        connected.push(output ?? 0)
      },
    }
    const context = {
      createGain() {
        return { gain: { value: 1 }, connect() { return undefined } }
      },
      destination: {},
    }
    connectAudibleOutputs(node as unknown as AudioWorkletNode, context as unknown as AudioContext)
    expect(connected).toEqual([...Array(AUDIBLE_OUTPUTS).keys()])
  })

  it('passes the invariant battery on every synthetic regression score', async () => {
    for (const score of REGRESSION_SCORES) {
      const report = await diagnoseScore(score.xml)
      expect(report.ok, `${score.id}\n${report.text}`).toBe(true)
    }
  })

  it('passes the invariant battery on the sample SATB fixture', async () => {
    const xml = readFileSync(resolve('tests/fixtures/sample-satb.xml'), 'utf8')
    const report = await diagnoseScore(xml)
    expect(report.ok, report.text).toBe(true)
  })
})
