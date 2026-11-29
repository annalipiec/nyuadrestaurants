import { useSyncExternalStore } from 'react'

// Install ("Add to Home Screen") support for InstallScreen and the install prompts.
//
// Chrome/Edge/Samsung Internet fire `beforeinstallprompt` once, early in page load, when the app is
// installable — this module is imported from main.tsx so the event is captured before any screen
// mounts, then replayed via prompt() when the user taps "Install". Safari never fires it; iPhone
// users follow the written Share → Add to Home Screen steps instead.

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installedThisSession = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // keep the browser's own mini-infobar from popping up; we offer a button
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installedThisSession = true
    notify()
  })
}

/** Running as the installed app (home-screen icon), not in a browser tab. */
export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export type Platform = 'ios' | 'android' | 'desktop'

export function detectPlatform(): Platform {
  const ua = navigator.userAgent
  // iPadOS 13+ reports itself as a Mac; touch support gives it away.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Live install state: whether a one-tap install is available, and whether it's already installed. */
export function useInstallState() {
  const canPrompt = useSyncExternalStore(subscribe, () => deferredPrompt !== null, () => false)
  const installed = useSyncExternalStore(subscribe, () => installedThisSession || isStandalone(), () => false)
  return { canPrompt, installed }
}

/** Shows the browser's install dialog. Resolves true if the user accepted. */
export async function promptInstall() {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  deferredPrompt = null // can only be used once
  notify()
  await event.prompt()
  const { outcome } = await event.userChoice
  return outcome === 'accepted'
}

const HINT_DISMISSED_KEY = 'ad_bites_install_hint_dismissed'

export function installHintDismissed() {
  try {
    return localStorage.getItem(HINT_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

export function dismissInstallHint() {
  try {
    localStorage.setItem(HINT_DISMISSED_KEY, '1')
  } catch {
    // storage blocked (private mode): the hint just comes back next visit
  }
}
