import { withoutSustainPedal } from './midiChannels'

// Play in the browser and WAV export must feed the synthesizer the same
// events. A stuck damper is stripped here so neither path can skip it.
export function preparePlaybackMidi(midiBase64: string): string {
  return withoutSustainPedal(midiBase64)
}

export function playbackBytes(midiBase64: string): Uint8Array {
  const prepared = preparePlaybackMidi(midiBase64)
  const binary = atob(prepared)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}
