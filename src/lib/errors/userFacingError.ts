const SOUND_FONT = 'No se pudo cargar el sonido del ensayo. Comprueba la conexión e inténtalo de nuevo.'
const SYNTH = 'El audio aún no está listo. Pulsa Reintentar.'
const NON_JSON = 'El servidor de reconocimiento no respondió bien. Inténtalo de nuevo.'
const NETWORK = 'No se pudo contactar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
const NO_SCORE = 'No hay ninguna partitura abierta. Sube un archivo para empezar.'
const GENERIC_READ = 'No se pudo leer la partitura. Prueba con otro archivo o inténtalo de nuevo.'
const GENERIC_AUDIO = 'No se pudo preparar el audio. Pulsa Reintentar.'
const GENERIC_EDIT = 'No se pudo aplicar el cambio en la nota. Inténtalo de nuevo.'
const GENERIC_EXPORT = 'No se pudo descargar el audio. Pulsa Reintentar.'

function rawMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  return ''
}

function looksTechnical(message: string): boolean {
  return /soundfont|sintetizador|unexpected token|json|failed to fetch|networkerror|load failed|no score loaded|internal server|econn|etimedout|aborterror/i.test(message)
    || /^error\b/i.test(message)
    || /[A-Z][a-z]+Error:/.test(message)
}

export function toUserFacingError(error: unknown, fallback: string): string {
  const message = rawMessage(error).trim()
  if (!message) return fallback

  if (/soundfont/i.test(message)) return SOUND_FONT
  if (/sintetizador no inicializado/i.test(message)) return SYNTH
  if (/unexpected token|not valid json|non.?json|json\.parse/i.test(message)) return NON_JSON
  if (/failed to fetch|networkerror|load failed|econn|network request failed/i.test(message)) return NETWORK
  if (/no score loaded/i.test(message)) return NO_SCORE

  if (looksTechnical(message)) return fallback
  return message
}

export const USER_ERROR = {
  read: GENERIC_READ,
  audio: GENERIC_AUDIO,
  edit: GENERIC_EDIT,
  export: GENERIC_EXPORT,
  nonJson: NON_JSON,
  network: NETWORK,
} as const
