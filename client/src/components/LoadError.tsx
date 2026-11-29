import './LoadError.css'
import { useOnline } from '../hooks/useOnline'

/**
 * Friendly message where content couldn't load — e.g. offline and this page was never opened
 * before, so the service worker has no saved copy of it.
 */
export default function LoadError({ what, onRetry }: { what: string; onRetry?: () => void }) {
  const online = useOnline()
  return (
    <div className="load-error" role="alert">
      <p className="load-error__title">{online ? `Couldn't load ${what}` : "You're offline"}</p>
      <p className="load-error__text">
        {online
          ? 'Something went wrong reaching AD Bites. Check your connection and try again.'
          : `This can't load without internet yet. Places you've already opened are saved on this device — reconnect to see the rest.`}
      </p>
      {onRetry && (
        <button type="button" className="load-error__retry" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
