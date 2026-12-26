import { parseXmlDocument, xmlParseFailed } from '../xml/parseXml'

export interface MeasureFillIssue {
  partId: string
  measure: string
  voice: string
  expected: number
  actual: number
}

function elements(parent: ParentNode, name: string): Element[] {
  const out: Element[] = []
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i]
    if (node.nodeType === 1 && (node as Element).localName === name) out.push(node as Element)
  }
  return out
}

function all(root: ParentNode, name: string): Element[] {
  const out: Element[] = []
  const walk = (node: ParentNode) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i]
      if (child.nodeType !== 1) continue
      const el = child as Element
      if (el.localName === name) out.push(el)
      walk(el)
    }
  }
  walk(root)
  return out
}

function first(parent: ParentNode, name: string): Element | null {
  return elements(parent, name)[0] ?? null
}

function text(parent: Element | null, name: string): string {
  if (!parent) return ''
  return (first(parent, name)?.textContent ?? '').trim()
}

function int(value: string): number {
  const n = parseInt(value, 10)
  return Number.isFinite(n) ? n : 0
}

function voiceEnd(measure: Element, voice: string): number {
  let cursor = 0
  let lastOnset = 0
  let end = 0
  for (let i = 0; i < measure.childNodes.length; i++) {
    const child = measure.childNodes[i]
    if (child.nodeType !== 1) continue
    const el = child as Element
    if (el.localName === 'backup') {
      cursor -= int(text(el, 'duration'))
    } else if (el.localName === 'forward') {
      cursor += int(text(el, 'duration'))
    } else if (el.localName === 'note') {
      const chord = first(el, 'chord') !== null
      const dur = int(text(el, 'duration'))
      const noteVoice = (text(el, 'voice') || '1')
      const onset = chord ? lastOnset : cursor
      if (noteVoice === voice) end = Math.max(end, onset + dur)
      if (!chord) {
        lastOnset = cursor
        cursor += dur
      }
    }
  }
  return end
}

function voicesIn(measure: Element): string[] {
  const voices = new Set<string>()
  for (const note of elements(measure, 'note')) {
    voices.add(text(note, 'voice') || '1')
  }
  return [...voices]
}

// Report every voice whose written duration does not fill the active meter.
// Pickup bars and explicit short endings are still reported so a silent gap
// cannot hide as "probably fine".
export function inspectMeasureFill(xml: string): MeasureFillIssue[] {
  if (!xml.includes('<score-partwise') && !xml.includes('<score-timewise')) return []
  const doc = parseXmlDocument(xml)
  if (xmlParseFailed(doc)) return []

  const issues: MeasureFillIssue[] = []
  for (const part of all(doc, 'part').filter((item) => item.getAttribute('id'))) {
    const partId = part.getAttribute('id') ?? ''
    let divisions = 1
    let beats = 4
    let beatType = 4
    for (const measure of elements(part, 'measure')) {
      for (const attributes of elements(measure, 'attributes')) {
        const nextDivisions = int(text(attributes, 'divisions'))
        if (nextDivisions > 0) divisions = nextDivisions
        const time = first(attributes, 'time')
        if (time) {
          const nextBeats = int(text(time, 'beats'))
          const nextType = int(text(time, 'beat-type'))
          if (nextBeats > 0) beats = nextBeats
          if (nextType > 0) beatType = nextType
        }
      }
      const expected = divisions * (4 / beatType) * beats
      const voices = voicesIn(measure)
      if (voices.length === 0) {
        issues.push({
          partId,
          measure: measure.getAttribute('number') ?? '?',
          voice: '1',
          expected,
          actual: 0,
        })
        continue
      }
      for (const voice of voices) {
        const actual = voiceEnd(measure, voice)
        if (Math.abs(actual - expected) > 1e-6) {
          issues.push({
            partId,
            measure: measure.getAttribute('number') ?? '?',
            voice,
            expected,
            actual,
          })
        }
      }
    }
  }
  return issues
}
