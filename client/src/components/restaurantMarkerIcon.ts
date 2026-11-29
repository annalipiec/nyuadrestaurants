import { divIcon } from 'leaflet'
import './restaurantMarker.css'
import { cuisineFlag } from '../utils/cuisineFlag'

/**
 * Restaurant map pin: a round flag of the cuisine's country (utils/cuisineFlag.ts) in a
 * brand-purple ring with a point, or — when the cuisine doesn't map to a country — the plain
 * teardrop pin that matches MapHeaderGraphic's illustrated pin.
 *
 * Uses --color-accent-strong (not --color-accent) deliberately: this pin sits on real map tile
 * imagery, not on one of our surface/card tokens, so a single consistent brand-purple pin
 * regardless of theme is right (see CLAUDE.md's accent vs accent-strong notes).
 */
// Small flags are inlined by Vite as data: URIs containing quotes, so escape before putting one in
// an HTML attribute (a CSS url('…') in an inline style breaks on them — that bug happened).
function escapeAttr(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

export function restaurantMarkerIcon(active = false, cuisine?: string, name?: string) {
  const flag = cuisine ? cuisineFlag(cuisine, name) : null
  if (flag) {
    const size = active ? 40 : 32 // flag circle diameter, including the ring
    const height = size + 9 // + the point underneath
    return divIcon({
      className: 'restaurant-marker',
      html: `
        <span class="flag-pin" style="--flag-pin-size:${size}px">
          <img class="flag-pin__flag" src="${escapeAttr(flag.url)}" alt="" />
          <span class="flag-pin__point"></span>
        </span>
      `,
      iconSize: [size, height],
      iconAnchor: [size / 2, height],
      popupAnchor: [0, -height],
    })
  }

  const size = active ? 38 : 30
  return divIcon({
    className: 'restaurant-marker',
    html: `
      <svg width="${size}" height="${size}" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 2a10 10 0 0 0-10 10c0 7.5 10 18 10 18s10-10.5 10-18A10 10 0 0 0 16 2Z"
              fill="var(--color-accent-strong)" stroke="var(--color-surface)" stroke-width="1.5" />
        <circle cx="16" cy="12.5" r="4.5" fill="var(--color-map-land)" />
      </svg>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  })
}
