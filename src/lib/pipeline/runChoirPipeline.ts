import { loadScore } from '../verovio/scoreRenderer'
import { prepareChoirScore } from '../musicxml/prepareChoirScore'
import { normalizeChoirRhythm } from '../musicxml/choirRhythm'
import { analyzeVoices } from '../musicxml/voiceIdentifier'
import { resolveNoteVoices } from '../musicxml/noteVoices'
import { rewriteMidiChannels } from '../audio/midiChannels'
import { preparePlaybackMidi } from '../audio/playbackMidi'
import type { PipelineSnapshot } from '../audio/pipelineInvariants'

export interface ChoirPipelineResult extends PipelineSnapshot {
  mei: string
}

export function preparePracticeXml(xml: string): string {
  return normalizeChoirRhythm(prepareChoirScore(xml))
}

export async function runChoirPipeline(xml: string): Promise<ChoirPipelineResult> {
  const practiceXml = preparePracticeXml(xml)
  const rendered = await loadScore(xml)
  const voices = analyzeVoices(practiceXml).voices.filter((voice) => voice.noteCount > 0)
  const noteVoices = resolveNoteVoices(rendered.mei, voices)
  const voiceChannels = Object.fromEntries(voices.map((voice) => [voice.id, voice.midiChannel]))
  const rewritten = rewriteMidiChannels({
    midiBase64: rendered.midi,
    notes: rendered.sounding,
    noteVoices,
    voiceChannels,
    fallbackMidiBase64: rendered.fallbackMidi,
    fallbackChannelMap: voiceChannels,
  })
  const playMidiBase64 = preparePlaybackMidi(rewritten.midiBase64)
  const wavMidiBase64 = preparePlaybackMidi(rewritten.midiBase64)
  return {
    sourceXml: xml,
    practiceXml,
    mei: rendered.mei,
    midiBase64: playMidiBase64,
    playMidiBase64,
    wavMidiBase64,
    rewritten: rewritten.rewritten,
    voiceCount: voices.length,
    voiceChannels: Object.values(rewritten.channelMap),
  }
}
