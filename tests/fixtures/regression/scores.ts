// Synthetic choir scores. Each one isolates a class of bug the audio
// pipeline already hit, without using copyrighted editions.

function note(step: string, octave: number, duration: number, type: string, extra = ''): string {
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>1</voice><type>${type}</type>${extra}</note>`
}

function lyricNote(step: string, octave: number, duration: number, type: string, text: string, extra = ''): string {
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>1</voice><type>${type}</type><lyric><text>${text}</text></lyric>${extra}</note>`
}

function wrap(parts: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list>${parts}</part-list>
  ${body}
</score-partwise>`
}

const SATB_HEAD = `
  <score-part id="P1"><part-name>Soprano</part-name></score-part>
  <score-part id="P2"><part-name>Alto</part-name></score-part>
  <score-part id="P3"><part-name>Tenor</part-name></score-part>
  <score-part id="P4"><part-name>Bass</part-name></score-part>`

function satbPart(id: string, octave: number, steps: string[], extras = ''): string {
  const notes = steps.map((step, i) => note(step, octave, 1, 'quarter', i === 0 ? extras : '')).join('')
  return `<part id="${id}"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time>
    <clef><sign>${octave <= 3 ? 'F' : 'G'}</sign><line>${octave <= 3 ? '4' : '2'}</line></clef></attributes>
    ${notes}
  </measure></part>`
}

export const CLEAN_SATB = wrap(
  SATB_HEAD,
  [
    satbPart('P1', 5, ['C', 'D', 'E', 'F']),
    satbPart('P2', 4, ['E', 'F', 'G', 'A']),
    satbPart('P3', 4, ['G', 'A', 'B', 'C']),
    satbPart('P4', 3, ['C', 'D', 'E', 'F']),
  ].join('')
)

export const STUCK_PEDAL = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
    <direction><direction-type><pedal type="start"/></direction-type><sound damper-pedal="yes"/></direction>
    ${note('C', 5, 1, 'quarter')}
    <note><rest/><duration>1</duration><voice>1</voice><type>quarter</type></note>
    ${note('D', 5, 1, 'quarter')}
    <note><rest/><duration>1</duration><voice>1</voice><type>quarter</type></note>
  </measure></part>`
)

export const DANGLING_TIE = wrap(
  `<score-part id="P1"><part-name>Alto</part-name></score-part>`,
  `<part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      ${note('G', 4, 6, 'half', '<dot/><tie type="start"/><notations><tied type="start"/></notations>')}
    </measure>
    <measure number="2">
      <note><rest/><duration>6</duration><voice>1</voice><type>half</type><dot/></note>
    </measure>
    <measure number="3">
      ${note('G', 4, 4, 'half', '<tie type="stop"/><notations><tied type="stop"/></notations>')}
      <note><rest/><duration>2</duration><voice>1</voice><type>quarter</type></note>
    </measure>
  </part>`
)

export const UNDOTTED_HALF_34 = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>
   <score-part id="P2"><part-name>Alto</part-name></score-part>`,
  `<part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      ${note('C', 5, 2, 'quarter')}${note('D', 5, 2, 'quarter')}${note('E', 5, 2, 'quarter')}
    </measure>
    <measure number="2">
      ${note('F', 5, 2, 'quarter')}${note('G', 5, 2, 'quarter')}${note('A', 5, 2, 'quarter')}
    </measure>
  </part>
  <part id="P2">
    <measure number="1">
      <attributes><divisions>2</divisions><time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      ${note('G', 4, 4, 'half')}
    </measure>
    <measure number="2">
      ${note('A', 4, 6, 'half', '<dot/>')}
    </measure>
  </part>`
)

const four = (xml: string) => xml.repeat(4)

export const PIANO_WITH_LYRICS = wrap(
  `<score-part id="P1"><part-name>Voice</part-name></score-part>
   <score-part id="P2"><part-name>Piano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
    ${four(lyricNote('A', 4, 1, 'quarter', 'Donne'))}
  </measure>
  <measure number="2">${four(lyricNote('A', 4, 1, 'quarter', 'Donne'))}</measure></part>
  <part id="P2"><measure number="1">
    <attributes><divisions>1</divisions><staves>2</staves>
      <clef number="1"><sign>G</sign><line>2</line></clef>
      <clef number="2"><sign>F</sign><line>4</line></clef>
    </attributes>
    ${four(`<note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><staff>1</staff><type>quarter</type><lyric><text>leur</text></lyric></note>`)}
    <backup><duration>4</duration></backup>
    ${four(`<note><pitch><step>C</step><octave>3</octave></pitch><duration>1</duration><voice>2</voice><staff>2</staff><type>quarter</type></note>`)}
  </measure>
  <measure number="2">
    ${four(`<note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><staff>1</staff><type>quarter</type><lyric><text>leur</text></lyric></note>`)}
    <backup><duration>4</duration></backup>
    ${four(`<note><pitch><step>C</step><octave>3</octave></pitch><duration>1</duration><voice>2</voice><staff>2</staff><type>quarter</type></note>`)}
  </measure></part>`
)

export const ORGAN_WITH_LYRICS = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>
   <score-part id="P2"><part-name>Organ</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${four(lyricNote('C', 5, 1, 'quarter', 'Ky'))}
  </measure>
  <measure number="2">${four(lyricNote('C', 5, 1, 'quarter', 'Ky'))}</measure></part>
  <part id="P2"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${four(lyricNote('G', 4, 1, 'quarter', 'ri'))}
  </measure>
  <measure number="2">${four(lyricNote('G', 4, 1, 'quarter', 'ri'))}</measure></part>`
)

export const TWO_SUNG_LAYERS = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
    ${Array.from({ length: 4 }, () => `<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><lyric><text>Ky</text></lyric></note>`).join('')}
    <backup><duration>4</duration></backup>
    ${Array.from({ length: 4 }, () => `<note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><voice>2</voice><type>quarter</type><lyric><text>ri</text></lyric></note>`).join('')}
  </measure>
  <measure number="2">
    ${Array.from({ length: 4 }, () => `<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type><lyric><text>Ky</text></lyric></note>`).join('')}
    <backup><duration>4</duration></backup>
    ${Array.from({ length: 4 }, () => `<note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><voice>2</voice><type>quarter</type><lyric><text>ri</text></lyric></note>`).join('')}
  </measure></part>`
)

export const PRINTED_METRONOME = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    <direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>96</per-minute></metronome></direction-type>
      <sound tempo="96"/></direction>
    ${note('C', 5, 2, 'half')}
    <direction><sound tempo="40"/></direction>
    ${note('D', 5, 2, 'half')}
  </measure></part>`
)

export const DOTTED_HALF_METRONOME = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes>
    <direction><direction-type><metronome><beat-unit>half</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>
    ${note('C', 5, 3, 'half', '<dot/>')}
  </measure></part>`
)

export const NO_METRONOME = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${note('C', 5, 4, 'whole')}
  </measure></part>`
)

export const PAGE_ONE_SOPRANO = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${four(note('C', 5, 1, 'quarter'))}
  </measure></part>`
)

export const PAGE_TWO_SA = wrap(
  `<score-part id="P1"><part-name>Soprano</part-name></score-part>
   <score-part id="P2"><part-name>Alto</part-name></score-part>`,
  `<part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${four(note('D', 5, 1, 'quarter'))}
  </measure></part>
  <part id="P2"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    ${four(note('E', 4, 1, 'quarter'))}
  </measure></part>`
)

export const REGRESSION_SCORES: { id: string; xml: string }[] = [
  { id: 'clean-satb', xml: CLEAN_SATB },
  { id: 'stuck-pedal', xml: STUCK_PEDAL },
  { id: 'dangling-tie', xml: DANGLING_TIE },
  { id: 'undotted-half-34', xml: UNDOTTED_HALF_34 },
  { id: 'piano-with-lyrics', xml: PIANO_WITH_LYRICS },
  { id: 'organ-with-lyrics', xml: ORGAN_WITH_LYRICS },
  { id: 'two-sung-layers', xml: TWO_SUNG_LAYERS },
  { id: 'printed-metronome', xml: PRINTED_METRONOME },
  { id: 'dotted-half-metronome', xml: DOTTED_HALF_METRONOME },
  { id: 'no-metronome', xml: NO_METRONOME },
]
