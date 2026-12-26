export interface MidiNoteEvent {
  tick: number
  pitch: number
  channel: number
  velocity: number
  kind: 'on' | 'off'
}

export interface MidiControlEvent {
  tick: number
  channel: number
  controller: number
  value: number
}

export interface MidiTempoEvent {
  tick: number
  bpm: number
}

export interface InspectedMidi {
  ppq: number
  format: number
  trackCount: number
  notes: MidiNoteEvent[]
  controls: MidiControlEvent[]
  tempos: MidiTempoEvent[]
  endTick: number
}

function decodeBase64(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

function readVlq(data: Uint8Array, start: number): { value: number; next: number } {
  let value = 0
  let p = start
  while (p < data.length) {
    const c = data[p++]
    value = (value << 7) | (c & 0x7f)
    if ((c & 0x80) === 0) break
  }
  return { value, next: p }
}

export function inspectMidi(midiBase64: string): InspectedMidi | null {
  const bytes = decodeBase64(midiBase64)
  if (!bytes || bytes.length < 14) return null
  const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
  if (header !== 'MThd') return null
  const format = (bytes[8] << 8) | bytes[9]
  const trackCount = (bytes[10] << 8) | bytes[11]
  const ppq = (bytes[12] << 8) | bytes[13]
  if (ppq <= 0 || ppq >= 0x8000) return null

  const notes: MidiNoteEvent[] = []
  const controls: MidiControlEvent[] = []
  const tempos: MidiTempoEvent[] = []
  let endTick = 0
  let pos = 14

  while (pos + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3])
    const len = (bytes[pos + 4] << 24) | (bytes[pos + 5] << 16) | (bytes[pos + 6] << 8) | bytes[pos + 7]
    pos += 8
    if (pos + len > bytes.length) return null
    const data = bytes.subarray(pos, pos + len)
    pos += len
    if (type !== 'MTrk') continue

    let p = 0
    let tick = 0
    let running = 0
    while (p < data.length) {
      const delta = readVlq(data, p)
      tick += delta.value
      p = delta.next
      if (p >= data.length) break
      let status = data[p]
      if (status < 0x80) {
        status = running
      } else {
        p++
        if (status < 0xf0) running = status
      }
      if (status === 0xff) {
        if (p >= data.length) break
        const meta = data[p++]
        const length = readVlq(data, p)
        p = length.next
        const payload = data.subarray(p, p + length.value)
        p += length.value
        if (meta === 0x51 && payload.length >= 3) {
          const us = (payload[0] << 16) | (payload[1] << 8) | payload[2]
          if (us > 0) tempos.push({ tick, bpm: Math.round(60_000_000 / us) })
        }
        if (tick > endTick) endTick = tick
        continue
      }
      if (status === 0xf0 || status === 0xf7) {
        const length = readVlq(data, p)
        p = length.next + length.value
        continue
      }
      const kind = status & 0xf0
      const channel = status & 0x0f
      const needed = kind === 0xc0 || kind === 0xd0 ? 1 : 2
      if (p + needed > data.length) break
      const payload = data.subarray(p, p + needed)
      p += needed
      if (kind === 0x90 || kind === 0x80) {
        const pitch = payload[0] ?? 0
        const velocity = payload[1] ?? 0
        const on = kind === 0x90 && velocity > 0
        notes.push({ tick, pitch, channel, velocity, kind: on ? 'on' : 'off' })
      } else if (kind === 0xb0) {
        controls.push({
          tick,
          channel,
          controller: payload[0] ?? 0,
          value: payload[1] ?? 0,
        })
      }
      if (tick > endTick) endTick = tick
    }
  }

  notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch)
  controls.sort((a, b) => a.tick - b.tick)
  tempos.sort((a, b) => a.tick - b.tick)
  return { ppq, format, trackCount, notes, controls, tempos, endTick }
}
