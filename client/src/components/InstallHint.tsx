import { useState } from 'react'
import { Link } from 'react-router-dom'
import './InstallHint.css'
import { dismissInstallHint, installHintDismissed, useInstallState } from '../utils/install'

/**
 * "Get the app" card. `dismissible` (Explore) can be closed for good on this device; the Profile
 * one always shows until the app is installed.
 */
export default function InstallHint({ dismissible = false }: { dismissible?: boolean }) {
  const { installed } = useInstallState()
  const [hidden, setHidden] = useState(() => dismissible && installHintDismissed())
  if (installed || hidden) return null

  return (
    <div className="install-hint">
      <img src="/pwa-192x192.png" alt="" className="install-hint__icon" width={40} height={40} />
      <div className="install-hint__text">
        <p className="install-hint__title">Get the AD Bites app</p>
        <p className="install-hint__body">Add it to your home screen — free, no app store.</p>
      </div>
      <Link to="/install" className="install-hint__link">
        How
      </Link>
      {dismissible && (
        <button
          type="button"
          className="install-hint__close"
          aria-label="Hide this"
          onClick={() => {
            dismissInstallHint()
            setHidden(true)
          }}
        >
          ×
        </button>
      )}
    </div>
  )
}
