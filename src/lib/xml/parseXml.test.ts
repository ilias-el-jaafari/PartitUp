import { describe, expect, it } from 'vitest'
import { parseXmlDocument, xmlParseFailed } from './parseXml'

describe('parseXmlDocument', () => {
  it('reads Verovio attributes whose names contain a dot', () => {
    const mei = `<mei xmlns="http://www.music-encoding.org/ns/mei"><clef xml:id="c1" dis.place="below"/><note xml:id="n1" accid.ges="f"/></mei>`
    const doc = parseXmlDocument(mei)
    expect(xmlParseFailed(doc)).toBe(false)
    expect(doc.getElementsByTagName('clef')[0]?.getAttribute('dis.place')).toBe('below')
    expect(doc.getElementsByTagName('note')[0]?.getAttribute('accid.ges')).toBe('f')
    expect(doc.getElementsByTagName('note')[0]?.getAttribute('xml:id')).toBe('n1')
  })
})
