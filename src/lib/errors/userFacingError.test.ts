import { describe, expect, it } from 'vitest'
import { toUserFacingError, USER_ERROR } from './userFacingError'

describe('toUserFacingError', () => {
  it('maps SoundFont and synth failures to plain Spanish', () => {
    expect(toUserFacingError(new Error('No se pudo cargar el SoundFont (404)'), USER_ERROR.audio))
      .toMatch(/sonido del ensayo/)
    expect(toUserFacingError(new Error('Sintetizador no inicializado'), USER_ERROR.audio))
      .toMatch(/Reintentar/)
  })

  it('maps non-JSON and network failures', () => {
    expect(toUserFacingError(new SyntaxError('Unexpected token < in JSON'), USER_ERROR.read))
      .toMatch(/no respondió bien/)
    expect(toUserFacingError(new Error('Failed to fetch'), USER_ERROR.read))
      .toMatch(/conexión/)
  })

  it('keeps already friendly Spanish messages', () => {
    const friendly = 'Los archivos MIDI no traen la partitura. Sube MusicXML, una imagen o un PDF.'
    expect(toUserFacingError(new Error(friendly), USER_ERROR.read)).toBe(friendly)
  })

  it('falls back when the message is empty', () => {
    expect(toUserFacingError(null, USER_ERROR.edit)).toBe(USER_ERROR.edit)
  })
})
