import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import './AuthScreens.css'
import './InstallScreen.css'
import { detectPlatform, promptInstall, useInstallState, type Platform } from '../utils/install'

// Little inline versions of the buttons people need to find, so the steps match what they see.
const glyph = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  className: 'install-glyph',
}
const IosShare = () => (
  <svg {...glyph}>
    <path d="M8 9H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-2" />
    <path d="M12 15V3M8 7l4-4 4 4" />
  </svg>
)
const AddSquare = () => (
  <svg {...glyph}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8v8M8 12h8" />
  </svg>
)
const Dots = () => (
  <svg {...glyph} fill="currentColor" stroke="none">
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
)
const InstallArrow = () => (
  <svg {...glyph}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M12 7v6M9 10l3 3 3-3M8 20h8" />
  </svg>
)

const SECTIONS: { platform: Platform; title: string; steps: ReactNode[]; note?: ReactNode }[] = [
  {
    platform: 'ios',
    title: 'iPhone or iPad',
    steps: [
      <>Open <strong>ad-bites.vercel.app</strong> in <strong>Safari</strong>.</>,
      <>Tap the <strong>Share</strong> button <IosShare /> at the bottom of the screen (at the top on iPad).</>,
      <>Scroll down and tap <strong>Add to Home Screen</strong> <AddSquare />.</>,
      <>Tap <strong>Add</strong>. AD Bites now opens from your home screen like any other app.</>,
    ],
    note: (
      <>
        Using Chrome on iPhone? On iOS 16.4 or later, tap <IosShare /> in the address bar, then{' '}
        <strong>Add to Home Screen</strong>. On older versions, open the link in Safari first.
      </>
    ),
  },
  {
    platform: 'android',
    title: 'Android',
    steps: [
      <>Open <strong>ad-bites.vercel.app</strong> in <strong>Chrome</strong>.</>,
      <>Tap the menu <Dots /> in the top-right corner.</>,
      <>Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>), then <strong>Install</strong>.</>,
      <>Find AD Bites on your home screen or in your app drawer.</>,
    ],
    note: <>Samsung Internet: tap the menu ☰, then <strong>Add page to</strong> → <strong>Home screen</strong>.</>,
  },
  {
    platform: 'desktop',
    title: 'Laptop or computer',
    steps: [
      <>Open <strong>ad-bites.vercel.app</strong> in <strong>Chrome</strong> or <strong>Edge</strong>.</>,
      <>Click the install icon <InstallArrow /> at the right end of the address bar.</>,
      <>Click <strong>Install</strong>. AD Bites opens in its own window and gets a Dock / Start menu icon.</>,
    ],
    note: <>Safari on a Mac (macOS Sonoma or later): <strong>File</strong> → <strong>Add to Dock</strong>.</>,
  },
]

/** "How to install AD Bites" — platform-specific steps, plus a one-tap button where the browser allows it. */
export default function InstallScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const { canPrompt, installed } = useInstallState()
  const [platform] = useState<Platform>(() => detectPlatform())
  const [declined, setDeclined] = useState(false)

  const goBack = () => (location.key === 'default' ? navigate('/') : navigate(-1))
  // Your own device's instructions first, opened; the others collapsed below.
  const ordered = [...SECTIONS].sort((a, b) => Number(b.platform === platform) - Number(a.platform === platform))

  async function install() {
    const accepted = await promptInstall()
    if (!accepted) setDeclined(true)
  }

  return (
    <div className="auth-screen install-screen">
      <button type="button" className="auth-screen__back install-screen__back" onClick={goBack}>
        ‹ Back
      </button>
      <img src="/pwa-192x192.png" alt="" className="install-screen__icon" width={72} height={72} />
      <h1 className="auth-screen__title">Get the AD Bites app</h1>
      <p className="auth-screen__subtitle">
        Add AD Bites to your home screen: it opens full-screen like a normal app, loads faster, and the
        restaurants and shuttle times you've looked at still work without signal. It's free, there's no app
        store, and it takes about 10 seconds.
      </p>

      {installed ? (
        <div className="install-screen__done">
          <p className="install-screen__done-title">✓ You're using the app</p>
          <p className="auth-screen__subtitle">AD Bites is installed on this device. Enjoy!</p>
        </div>
      ) : (
        <>
          {canPrompt && (
            <div className="install-screen__quick">
              <button type="button" className="auth-form__submit install-screen__button" onClick={install}>
                Install AD Bites
              </button>
              {declined && (
                <p className="install-screen__hint">No problem — you can follow the steps below any time.</p>
              )}
            </div>
          )}

          {ordered.map((section) => (
            <details key={section.platform} className="install-steps" open={section.platform === platform}>
              <summary className="install-steps__summary">
                {section.title}
                {section.platform === platform && <span className="install-steps__badge">This device</span>}
              </summary>
              <ol className="install-steps__list">
                {section.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              {section.note && <p className="install-steps__note">{section.note}</p>}
            </details>
          ))}
        </>
      )}
    </div>
  )
}
