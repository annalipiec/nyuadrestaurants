import './OfflineBanner.css'
import { useOnline } from '../hooks/useOnline'

/**
 * Shown while the device is offline. `inline` = a strip in MainTabsLayout just above the bottom
 * nav (pushes content up, never covers it); `floating` = a pill at the bottom of standalone screens
 * (restaurant page, timetable, auth…). App renders the floating one everywhere and CSS hides it
 * whenever the tab layout (with its inline strip) is on screen.
 */
export default function OfflineBanner({ variant }: { variant: 'inline' | 'floating' }) {
  const online = useOnline()
  if (online) return null
  return (
    <div className={`offline-banner offline-banner--${variant}`} role="status">
      You're offline — showing what's saved on this device.
    </div>
  )
}
