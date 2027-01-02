import { useEffect, useMemo, useState } from 'react'
import { Undo2, Redo2, MousePointer2, X, ArrowUp, ArrowDown, Trash2, Plus, ChevronDown, ChevronUp } from 'lucide-react'
import { useCorrectionStore } from '../../stores/correctionStore'
import { useVoiceStore } from '../../stores/voiceStore'
import { useScoreStore } from '../../stores/scoreStore'
import { useEditHistory } from '../../stores/editHistoryStore'
import { VOICE_LABELS, VoiceType } from '../../types/voice'
import { findSuspectNotes } from '../../lib/musicxml/suspectNotes'

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function CorrectionToolbar() {
  const selectedNoteIds = useCorrectionStore((s) => s.selectedNoteIds)
  const selectNotes = useCorrectionStore((s) => s.selectNotes)
  const clearSelection = useCorrectionStore((s) => s.clearSelection)
  const reassignSelectedTo = useCorrectionStore((s) => s.reassignSelectedTo)
  const correctionMode = useCorrectionStore((s) => s.correctionMode)
  const setCorrectionMode = useCorrectionStore((s) => s.setCorrectionMode)
  const voices = useVoiceStore((s) => s.voices)
  const nudgeSelectedNotes = useScoreStore((s) => s.nudgeSelectedNotes)
  const nudgeNoteIds = useScoreStore((s) => s.nudgeNoteIds)
  const deleteSelectedNotes = useScoreStore((s) => s.deleteSelectedNotes)
  const deleteNoteIds = useScoreStore((s) => s.deleteNoteIds)
  const addNotesFromSelectedRests = useScoreStore((s) => s.addNotesFromSelectedRests)
  const undoEdit = useScoreStore((s) => s.undoEdit)
  const redoEdit = useScoreStore((s) => s.redoEdit)
  const mei = useScoreStore((s) => s.editedMei ?? s.mei)
  const past = useEditHistory((s) => s.past.length)
  const future = useEditHistory((s) => s.future.length)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  const suspects = useMemo(() => {
    if (!mei) return []
    return findSuspectNotes(mei).filter((note) => !dismissed.has(note.id))
  }, [mei, dismissed])

  const currentSuspect = suspects[0]
  const suspectSelected = Boolean(currentSuspect && selectedNoteIds.has(currentSuspect.id))
  const hasSelection = selectedNoteIds.size > 0

  useEffect(() => {
    if (!currentSuspect) return
    selectNotes([currentSuspect.id])
    const frame = window.requestAnimationFrame(() => {
      const el = document.getElementById(currentSuspect.id)
      el?.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [currentSuspect?.id, selectNotes])

  const applySuspect = () => {
    if (!currentSuspect || !selectedNoteIds.has(currentSuspect.id)) return
    if (currentSuspect.steps === null) {
      const ok = window.confirm(
        'Esta corrección quitará la nota y la convertirá en un silencio. ¿Quieres continuar?'
      )
      if (!ok) return
      void deleteNoteIds([currentSuspect.id])
      return
    }
    void nudgeNoteIds([currentSuspect.id], currentSuspect.steps)
  }

  return (
    <div className="bg-white border-b border-gray-200 px-3 sm:px-4 py-2 flex flex-col gap-2 shrink-0">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setCorrectionMode(!correctionMode)}
          className="min-h-11 text-xs text-gray-500 hover:text-gray-800 underline-offset-2 hover:underline"
        >
          {correctionMode ? 'Ocultar corrección manual' : 'Corregir notas (solo si hace falta)'}
        </button>
        {suspects.length > 0 && (
          <span className="text-xs text-amber-800">
            {suspects.length} nota{suspects.length > 1 ? 's' : ''} dudosa{suspects.length > 1 ? 's' : ''}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => { void undoEdit() }}
            disabled={past === 0}
            className="min-h-11 min-w-11 p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"
            title="Deshacer (Ctrl+Z)"
            aria-label="Deshacer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { void redoEdit() }}
            disabled={future === 0}
            className="min-h-11 min-w-11 p-1.5 rounded hover:bg-gray-100 disabled:opacity-30"
            title="Rehacer (Ctrl+Shift+Z)"
            aria-label="Rehacer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {currentSuspect && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-600">{currentSuspect.reason}</span>
          <button
            type="button"
            className="min-h-11 px-3 py-2 rounded bg-amber-100 text-amber-900 hover:bg-amber-200 disabled:opacity-40"
            onClick={applySuspect}
            disabled={!suspectSelected}
          >
            Aplicar
          </button>
          <button
            type="button"
            className="min-h-11 px-3 py-2 rounded border border-gray-200 text-gray-600 hover:bg-gray-50"
            onClick={() => setDismissed((prev) => new Set(prev).add(currentSuspect.id))}
          >
            Ignorar
          </button>
        </div>
      )}

      {correctionMode && (
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <MousePointer2 className="w-4 h-4" />
            <span>Selecciona una nota solo para un caso excepcional</span>
          </div>
          {hasSelection && (
            <>
              <span className="text-sm text-blue-600 font-medium">
                {selectedNoteIds.size} nota{selectedNoteIds.size > 1 ? 's' : ''}
              </span>
              <button type="button" onClick={() => { void nudgeSelectedNotes(1) }} className="min-h-11 min-w-11 p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100" title="Subir un grado" aria-label="Subir un grado">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => { void nudgeSelectedNotes(-1) }} className="min-h-11 min-w-11 p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100" title="Bajar un grado" aria-label="Bajar un grado">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => { void deleteSelectedNotes() }} className="min-h-11 min-w-11 p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-red-50 hover:text-red-600" title="Borrar nota" aria-label="Borrar nota">
                <Trash2 className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => { void addNotesFromSelectedRests() }} className="min-h-11 min-w-11 p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-green-50 hover:text-green-700" title="Convertir silencio en nota" aria-label="Convertir silencio en nota">
                <Plus className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-xs text-gray-500">Asignar a:</span>
                {voices.map((voice) => {
                  const label = voice.type !== VoiceType.UNASSIGNED ? VOICE_LABELS[voice.type] : voice.label
                  return (
                    <button
                      key={voice.id}
                      type="button"
                      onClick={() => reassignSelectedTo(voice.id)}
                      className="min-h-11 px-2 py-1 text-xs rounded border hover:opacity-80"
                      style={{ borderColor: voice.color, color: voice.color, backgroundColor: `${voice.color}10` }}
                      title={`Asignar a ${label}`}
                    >
                      {voice.type !== VoiceType.UNASSIGNED ? voice.type : voice.label}
                    </button>
                  )
                })}
              </div>
              <button type="button" onClick={clearSelection} className="min-h-11 min-w-11 p-1.5 rounded hover:bg-gray-100 text-gray-500" title="Limpiar selección" aria-label="Limpiar selección">
                <X className="w-4 h-4" />
              </button>
            </>
          )}
          <span className="sr-only">{correctionMode ? <ChevronUp /> : <ChevronDown />}</span>
        </div>
      )}
    </div>
  )
}
