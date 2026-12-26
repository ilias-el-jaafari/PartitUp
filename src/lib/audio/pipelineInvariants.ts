import { inspectMidi, type InspectedMidi } from './midiInspect'
import { inspectMeasureFill, type MeasureFillIssue } from '../musicxml/measureFill'
import { expectedQuarterBpm } from '../musicxml/printedTempo'
import { analyzeVoices } from '../musicxml/voiceIdentifier'

export type InvariantId =
  | 'midi-parse'
  | 'note-pairs'
  | 'sustain-released'
  | 'sustain-through-rest'
  | 'measure-fill'
  | 'sung-parts'
  | 'tempo-map'
  | 'play-wav-midi'
  | 'voice-channels'

export interface InvariantFinding {
  id: InvariantId
  ok: boolean
  detail: string
}

export interface PipelineSnapshot {
  sourceXml: string
  practiceXml: string
  midiBase64: string
  playMidiBase64: string
  wavMidiBase64: string
  rewritten: boolean
  voiceCount: number
  voiceChannels: number[]
}

const SUSTAIN = new Set([64, 66])

function finding(id: InvariantId, ok: boolean, detail: string): InvariantFinding {
  return { id, ok, detail }
}

function pairNotes(midi: InspectedMidi): { unpairedOn: number; unpairedOff: number; openAtEnd: number } {
  const open = new Map<string, number>()
  let unpairedOff = 0
  for (const event of midi.notes) {
    const key = `${event.channel}:${event.pitch}`
    if (event.kind === 'on') {
      open.set(key, (open.get(key) ?? 0) + 1)
    } else {
      const count = open.get(key) ?? 0
      if (count <= 0) unpairedOff++
      else open.set(key, count - 1)
    }
  }
  let unpairedOn = 0
  for (const count of open.values()) unpairedOn += count
  return { unpairedOn, unpairedOff, openAtEnd: unpairedOn }
}

function sustainLeftOn(midi: InspectedMidi): string[] {
  const state = new Map<string, number>()
  for (const event of midi.controls) {
    if (!SUSTAIN.has(event.controller)) continue
    state.set(`${event.channel}:${event.controller}`, event.value)
  }
  const stuck: string[] = []
  for (const [key, value] of state) {
    if (value >= 64) stuck.push(`${key}=${value}`)
  }
  return stuck
}

function sustainEvents(midi: InspectedMidi): number {
  return midi.controls.filter((event) => SUSTAIN.has(event.controller)).length
}

function soundingDuring(midi: InspectedMidi, start: number, end: number): boolean {
  const open = new Map<string, number>()
  const timeline = [...midi.notes].sort((a, b) => a.tick - b.tick || (a.kind === 'off' ? -1 : 1))
  for (const event of timeline) {
    if (event.tick >= end) break
    const key = `${event.channel}:${event.pitch}`
    if (event.kind === 'on') open.set(key, (open.get(key) ?? 0) + 1)
    else open.set(key, Math.max(0, (open.get(key) ?? 0) - 1))
    if (event.tick >= start && event.tick < end) {
      for (const count of open.values()) {
        if (count > 0) return true
      }
    }
  }
  // Notes that started earlier and were never released still cover the window.
  if (start > 0) {
    const held = new Map<string, number>()
    for (const event of timeline) {
      if (event.tick >= start) break
      const key = `${event.channel}:${event.pitch}`
      if (event.kind === 'on') held.set(key, (held.get(key) ?? 0) + 1)
      else held.set(key, Math.max(0, (held.get(key) ?? 0) - 1))
    }
    for (const count of held.values()) {
      if (count > 0) return true
    }
  }
  return false
}

export function checkMidiNotePairs(midiBase64: string): InvariantFinding {
  const midi = inspectMidi(midiBase64)
  if (!midi) return finding('note-pairs', false, 'No se pudo leer el MIDI')
  const pairs = pairNotes(midi)
  const ok = pairs.unpairedOn === 0 && pairs.unpairedOff === 0
  return finding(
    'note-pairs',
    ok,
    ok
      ? `${midi.notes.filter((n) => n.kind === 'on').length} note-on emparejados`
      : `note-on sin cierre: ${pairs.unpairedOn}; note-off huérfanos: ${pairs.unpairedOff}`
  )
}

export function checkSustainReleased(midiBase64: string): InvariantFinding {
  const midi = inspectMidi(midiBase64)
  if (!midi) return finding('sustain-released', false, 'No se pudo leer el MIDI')
  const stuck = sustainLeftOn(midi)
  const leftover = sustainEvents(midi)
  const ok = stuck.length === 0 && leftover === 0
  return finding(
    'sustain-released',
    ok,
    ok ? 'Sin pedal de resonancia' : `Pedal residual: ${stuck.join(', ') || `${leftover} eventos CC64/66`}`
  )
}

export function checkTempoMap(sourceXml: string, midiBase64: string): InvariantFinding {
  const midi = inspectMidi(midiBase64)
  if (!midi) return finding('tempo-map', false, 'No se pudo leer el MIDI')
  const expected = expectedQuarterBpm(sourceXml)
  const bpms = [...new Set(midi.tempos.map((item) => item.bpm))]
  if (midi.tempos.length === 0) {
    return finding('tempo-map', expected === 120, `MIDI sin tempo; se esperaba ${expected}`)
  }
  const steady = bpms.length === 1
  const matches = bpms[0] === expected
  const ok = steady && matches
  return finding(
    'tempo-map',
    ok,
    ok ? `Tempo estable ${expected}` : `Tempo MIDI ${bpms.join('/')} frente a ${expected} impreso o por defecto`
  )
}

export function checkMeasureFill(practiceXml: string): { finding: InvariantFinding; issues: MeasureFillIssue[] } {
  const issues = inspectMeasureFill(practiceXml)
  const ok = issues.length === 0
  return {
    issues,
    finding: finding(
      'measure-fill',
      ok,
      ok
        ? 'Cada voz llena su compás'
        : issues.slice(0, 8).map((issue) => `${issue.partId} c.${issue.measure} v${issue.voice}: ${issue.actual}/${issue.expected}`).join('; ')
    ),
  }
}

export function checkSungParts(sourceXml: string, practiceXml: string, midiBase64: string): InvariantFinding {
  const before = analyzeVoices(sourceXml).voices.filter((voice) => voice.noteCount > 0)
  const after = analyzeVoices(practiceXml).voices.filter((voice) => voice.noteCount > 0)
  const midi = inspectMidi(midiBase64)
  const midiOns = midi?.notes.filter((note) => note.kind === 'on').length ?? 0
  const ok = before.length > 0 && after.length === before.length && midiOns > 0
  return finding(
    'sung-parts',
    ok,
    ok
      ? `${after.length} voces cantadas de entrada y de salida`
      : `Voces de entrada ${before.length}, de salida ${after.length}, note-on ${midiOns}`
  )
}

export function checkPlayWavMidi(playMidiBase64: string, wavMidiBase64: string): InvariantFinding {
  const ok = playMidiBase64 === wavMidiBase64 && playMidiBase64.length > 0
  return finding(
    'play-wav-midi',
    ok,
    ok ? 'Play y WAV usan el mismo MIDI' : 'Play y WAV no consumen los mismos eventos'
  )
}

export function checkVoiceChannels(snapshot: PipelineSnapshot): InvariantFinding {
  const midi = inspectMidi(snapshot.midiBase64)
  if (!midi) return finding('voice-channels', false, 'No se pudo leer el MIDI')
  const channels = [...new Set(midi.notes.filter((note) => note.kind === 'on').map((note) => note.channel))]
  if (snapshot.voiceCount <= 1) {
    return finding('voice-channels', channels.length >= 1, `Canales MIDI: ${channels.join(',') || 'ninguno'}`)
  }
  const ok = snapshot.rewritten && channels.length >= snapshot.voiceCount
  return finding(
    'voice-channels',
    ok,
    ok
      ? `${channels.length} canales para ${snapshot.voiceCount} voces`
      : `Reescritura ${snapshot.rewritten ? 'sí' : 'no'}; canales ${channels.join(',') || 'ninguno'} para ${snapshot.voiceCount} voces`
  )
}

export function checkNoSustainThroughRest(practiceXml: string, midiBase64: string): InvariantFinding {
  const midi = inspectMidi(midiBase64)
  if (!midi) return finding('sustain-through-rest', false, 'No se pudo leer el MIDI')
  if (sustainEvents(midi) > 0) {
    return finding('sustain-through-rest', false, 'Hay pedal; las notas pueden seguir en el silencio')
  }

  // A fully silent window in the MIDI, when the prepared score writes a rest
  // that fills a bar, must stay silent. This catches a tie that kept ringing.
  const issues: string[] = []
  const parserDoc = practiceXml
  if (parserDoc.includes('<rest')) {
    const silentBars = findSilentMeasures(practiceXml)
    for (const bar of silentBars) {
      const start = Math.round(bar.startQuarters * midi.ppq)
      const end = Math.round(bar.endQuarters * midi.ppq)
      if (end > start && soundingDuring(midi, start, end)) {
        issues.push(`silencio c.${bar.measure} de ${bar.partId}`)
      }
    }
  }
  const ok = issues.length === 0
  return finding(
    'sustain-through-rest',
    ok,
    ok ? 'Los silencios de compás quedan mudos' : issues.join('; ')
  )
}

function findSilentMeasures(xml: string): { partId: string; measure: string; startQuarters: number; endQuarters: number }[] {
  const silent: { partId: string; measure: string; startQuarters: number; endQuarters: number }[] = []
  const partBlocks = xml.split(/<part\b/).slice(1)
  let originByPart = 0
  for (const block of partBlocks) {
    const id = block.match(/\bid="([^"]+)"/)?.[1] ?? '?'
    const measures = block.split(/<measure\b/).slice(1)
    let divisions = 1
    let beats = 4
    let beatType = 4
    originByPart = 0
    for (const measure of measures) {
      const div = measure.match(/<divisions>\s*(\d+)\s*<\/divisions>/)
      if (div) divisions = parseInt(div[1], 10) || divisions
      const time = measure.match(/<beats>\s*(\d+)\s*<\/beats>[\s\S]*?<beat-type>\s*(\d+)\s*<\/beat-type>/)
      if (time) {
        beats = parseInt(time[1], 10) || beats
        beatType = parseInt(time[2], 10) || beatType
      }
      const barQuarters = (4 / beatType) * beats
      const number = measure.match(/\bnumber="([^"]+)"/)?.[1] ?? '?'
      const hasPitch = /<pitch[\s>]/.test(measure)
      const hasRest = /<rest[\s/>]/.test(measure)
      if (!hasPitch && hasRest) {
        silent.push({
          partId: id,
          measure: number,
          startQuarters: originByPart,
          endQuarters: originByPart + barQuarters,
        })
      }
      originByPart += barQuarters
    }
  }
  return silent
}

export function evaluatePipeline(snapshot: PipelineSnapshot): InvariantFinding[] {
  const midi = inspectMidi(snapshot.midiBase64)
  const findings: InvariantFinding[] = [
    finding('midi-parse', midi !== null, midi ? `ppq ${midi.ppq}, ${midi.trackCount} pistas` : 'MIDI ilegible'),
    checkMidiNotePairs(snapshot.midiBase64),
    checkSustainReleased(snapshot.midiBase64),
    checkNoSustainThroughRest(snapshot.practiceXml, snapshot.midiBase64),
    checkMeasureFill(snapshot.practiceXml).finding,
    checkSungParts(snapshot.sourceXml, snapshot.practiceXml, snapshot.midiBase64),
    checkTempoMap(snapshot.sourceXml, snapshot.midiBase64),
    checkPlayWavMidi(snapshot.playMidiBase64, snapshot.wavMidiBase64),
    checkVoiceChannels(snapshot),
  ]
  return findings
}

export function findingsOk(findings: InvariantFinding[]): boolean {
  return findings.every((item) => item.ok)
}

export function formatFindings(findings: InvariantFinding[]): string {
  return findings.map((item) => `${item.ok ? 'OK' : 'FALLO'}  ${item.id}: ${item.detail}`).join('\n')
}
