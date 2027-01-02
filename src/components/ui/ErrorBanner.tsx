interface ErrorBannerProps {
  message: string
  onRetry?: () => void
  onDismiss?: () => void
}

export function ErrorBanner({ message, onRetry, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm"
    >
      <p className="text-center">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 px-3 py-2 rounded-lg bg-white border border-red-300 text-red-800 hover:bg-red-100"
        >
          Reintentar
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-11 px-3 py-2 rounded-lg text-red-800 hover:bg-red-100"
        >
          Cerrar
        </button>
      )}
    </div>
  )
}
