import { parseXmlDocument, xmlParseFailed } from '../xml/parseXml'

const BEAT_QUARTERS: Record<string, number> = {
  longa: 16,
  long: 16,
  breve: 8,
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  '16th': 0.25,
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
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i]
    if (node.nodeType === 1 && (node as Element).localName === name) return node as Element
  }
  return null
}

function textOf(el: Element | null): string {
  return (el?.textContent ?? '').trim()
}

export const DEFAULT_QUARTER_BPM = 120

// Quarter-note BPM implied by the first printed metronome, else a sane
// sound@tempo, else the choir default of 120.
export function expectedQuarterBpm(xml: string): number {
  if (!xml.includes('<score-partwise') && !xml.includes('<score-timewise')) return DEFAULT_QUARTER_BPM
  const doc = parseXmlDocument(xml)
  if (xmlParseFailed(doc)) return DEFAULT_QUARTER_BPM

  const metronome = all(doc, 'metronome')[0]
  if (metronome) {
    const unit = textOf(first(metronome, 'beat-unit')) || 'quarter'
    const perMinute = parseInt(textOf(first(metronome, 'per-minute')), 10)
    const dotted = first(metronome, 'beat-unit-dot') !== null
    if (Number.isFinite(perMinute) && perMinute > 0) {
      const quarters = (BEAT_QUARTERS[unit] ?? 1) * (dotted ? 1.5 : 1)
      return Math.round(perMinute * quarters)
    }
  }

  for (const sound of all(doc, 'sound')) {
    const tempo = parseFloat(sound.getAttribute('tempo') ?? '')
    if (Number.isFinite(tempo) && tempo >= 30 && tempo <= 240) return Math.round(tempo)
  }
  return DEFAULT_QUARTER_BPM
}
