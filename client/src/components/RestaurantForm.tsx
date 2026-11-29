import { useState, type FormEvent } from 'react'
import '../pages/AuthScreens.css'
import '../pages/SuggestRestaurantScreen.css'
import { apiErrorMessage } from '../api/client'
import type { RawShuttleStop } from '../api/types'
import LocationPicker, { type LatLng } from './LocationPicker'

export type RestaurantFormValues = {
  name: string
  cuisine: string
  avg_meal_price_aed: number
  lat: number
  lng: number
  getting_there_note: string | null
  happy_hour_info: string | null
  description: string | null
  /** Admin edits only: a chosen stop id, or 'auto' for the nearest one. */
  nearest_shuttle_stop_id?: number | 'auto'
}

/** "24.4888, 54.3608" (as copied from Google Maps) → coordinates, or null. */
function parseCoords(text: string): LatLng | null {
  const m = /(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/.exec(text)
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

const fmt = (p: LatLng) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`

/**
 * The restaurant fields + tap-to-pin map, shared by "Suggest a restaurant" (students) and
 * "Edit restaurant" (admins). Pass `stops` to also show the description and shuttle-stop fields
 * (admin edit). Resolves `onSubmit` → success; a thrown API error is shown under the form.
 */
export default function RestaurantForm({
  initial,
  stops,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<RestaurantFormValues> & { nearest_shuttle_stop_id?: number | 'auto' | null }
  stops?: RawShuttleStop[]
  submitLabel: string
  onSubmit: (values: RestaurantFormValues) => Promise<void>
}) {
  const startPoint = initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null
  const [name, setName] = useState(initial?.name ?? '')
  const [cuisine, setCuisine] = useState(initial?.cuisine ?? '')
  const [price, setPrice] = useState(initial?.avg_meal_price_aed != null ? String(initial.avg_meal_price_aed) : '')
  const [point, setPoint] = useState<LatLng | null>(startPoint)
  const [coordsText, setCoordsText] = useState(startPoint ? fmt(startPoint) : '')
  const [gettingThere, setGettingThere] = useState(initial?.getting_there_note ?? '')
  const [happyHour, setHappyHour] = useState(initial?.happy_hour_info ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [stopId, setStopId] = useState<string>(
    initial?.nearest_shuttle_stop_id != null ? String(initial.nearest_shuttle_stop_id) : 'auto',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function pickOnMap(p: LatLng) {
    setPoint(p)
    setCoordsText(fmt(p))
  }

  function typeCoords(text: string) {
    setCoordsText(text)
    const parsed = parseCoords(text)
    if (parsed) setPoint(parsed)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!point) {
      setError('Tap the map (or paste coordinates) to show where the restaurant is.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSubmit({
        name: name.trim(),
        cuisine: cuisine.trim(),
        avg_meal_price_aed: Number(price),
        lat: point.lat,
        lng: point.lng,
        getting_there_note: gettingThere.trim() || null,
        happy_hour_info: happyHour.trim() || null,
        description: description.trim() || null,
        ...(stops ? { nearest_shuttle_stop_id: stopId === 'auto' ? 'auto' : Number(stopId) } : {}),
      })
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save that restaurant.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="suggest-field">
        <span className="suggest-field__label">Name</span>
        <input
          className="auth-form__input"
          required
          maxLength={80}
          placeholder="e.g. Bait El Khetyar"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="suggest-field">
        <span className="suggest-field__label">Cuisine</span>
        <input
          className="auth-form__input"
          required
          maxLength={50}
          placeholder="e.g. Lebanese"
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
        />
      </label>
      <label className="suggest-field">
        <span className="suggest-field__label">Average price per person for a main meal (AED)</span>
        <input
          className="auth-form__input"
          required
          type="number"
          inputMode="decimal"
          min={1}
          max={1000}
          step="any"
          placeholder="e.g. 35"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>

      <div className="suggest-field">
        <span className="suggest-field__label">Location — tap the map to drop a pin</span>
        <LocationPicker value={point} onChange={pickOnMap} cuisine={cuisine} name={name} />
        <input
          className="auth-form__input"
          placeholder="…or paste coordinates, e.g. 24.4888, 54.3608"
          value={coordsText}
          onChange={(e) => typeCoords(e.target.value)}
          aria-label="Coordinates"
        />
      </div>

      {stops && (
        <label className="suggest-field">
          <span className="suggest-field__label">Shuttle stop</span>
          <select className="auth-form__input" value={stopId} onChange={(e) => setStopId(e.target.value)}>
            <option value="auto">Nearest stop (automatic)</option>
            {stops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="suggest-field">
        <span className="suggest-field__label">Getting there (optional)</span>
        <input
          className="auth-form__input"
          maxLength={120}
          placeholder="e.g. WTC stop + 10 min walk"
          value={gettingThere}
          onChange={(e) => setGettingThere(e.target.value)}
        />
      </label>
      <label className="suggest-field">
        <span className="suggest-field__label">Happy hours / deals (optional)</span>
        <input
          className="auth-form__input"
          maxLength={120}
          placeholder="e.g. Mon–Fri 12–7 PM"
          value={happyHour}
          onChange={(e) => setHappyHour(e.target.value)}
        />
      </label>
      {stops && (
        <label className="suggest-field">
          <span className="suggest-field__label">Short description (optional)</span>
          <textarea
            className="auth-form__input suggest-field__textarea"
            maxLength={300}
            placeholder="e.g. Cheap, filling mandi — great for group dinners."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      )}

      {error && <p className="auth-form__error">{error}</p>}
      <button type="submit" className="auth-form__submit" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}
