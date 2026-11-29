import api from './client'
import type { PendingRestaurant } from './types'

// AD Bites team only (server/src/routes/admin.js) — the API returns 403 for everyone else.

export async function listPendingRestaurants() {
  const { data } = await api.get<{ restaurants: PendingRestaurant[] }>('/admin/restaurants/pending')
  return data.restaurants
}

export async function approveRestaurant(id: number) {
  await api.post(`/admin/restaurants/${id}/approve`)
}

export async function rejectRestaurant(id: number) {
  await api.delete(`/admin/restaurants/${id}`)
}

export type RestaurantUpdate = {
  name: string
  cuisine: string
  avg_meal_price_aed: number
  lat: number
  lng: number
  getting_there_note: string | null
  happy_hour_info: string | null
  description: string | null
  /** A shuttle stop id, or 'auto' for the nearest one. */
  nearest_shuttle_stop_id?: number | 'auto'
}

/** Edit any restaurant, live or pending. */
export async function updateRestaurant(id: number, values: RestaurantUpdate) {
  await api.put(`/admin/restaurants/${id}`, values)
}

/** Delete a restaurant for good, with its dishes, likes and tips. */
export async function removeRestaurant(id: number) {
  await api.delete(`/admin/restaurants/${id}/remove`)
}
