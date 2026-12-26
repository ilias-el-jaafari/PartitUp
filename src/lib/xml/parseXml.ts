// Verovio MEI uses dotted attribute names such as dis.place and accid.ges.
// Those names are valid XML, but some parsers (including the test DOM) reject
// the document. Sanitizing the names for the parse and restoring them on the
// live tree keeps voice mapping, editing, and export working on every score.

const DOTTED_ATTR = /(\s)([A-Za-z_:][\w:.-]*\.[\w:.-]*)(\s*=)/g

export function xmlParseFailed(doc: Document): boolean {
  if (doc.getElementsByTagName('parsererror').length > 0) return true
  const root = doc.documentElement
  return !root || root.localName === 'parsererror' || root.nodeName.toLowerCase() === 'parsererror'
}

function restoreDottedAttributes(doc: Document, replacements: { safe: string; original: string }[]) {
  if (replacements.length === 0) return
  const all = doc.getElementsByTagName('*')
  for (let i = 0; i < all.length; i++) {
    const el = all[i]
    if (!el) continue
    for (const { safe, original } of replacements) {
      if (!el.hasAttribute(safe)) continue
      const value = el.getAttribute(safe)
      el.removeAttribute(safe)
      if (value != null) el.setAttribute(original, value)
    }
  }
}

export function parseXmlDocument(xml: string): Document {
  const parser = new DOMParser()
  const direct = parser.parseFromString(xml, 'application/xml')
  if (!xmlParseFailed(direct)) return direct

  const replacements: { safe: string; original: string }[] = []
  const sanitized = xml.replace(/<[^>]+>/g, (tag) =>
    tag.replace(DOTTED_ATTR, (_match, space: string, name: string, eq: string) => {
      const safe = `data-dotted-${replacements.length}`
      replacements.push({ safe, original: name })
      return `${space}${safe}${eq}`
    })
  )
  const doc = parser.parseFromString(sanitized, 'application/xml')
  restoreDottedAttributes(doc, replacements)
  return doc
}
