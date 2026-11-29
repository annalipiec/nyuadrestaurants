import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import './RestaurantList.css'
import { listRestaurants } from '../api/restaurants'
import type { Restaurant } from '../api/types'
import RestaurantRow from '../components/RestaurantRow'
import LoadError from '../components/LoadError'
import InstallHint from '../components/InstallHint'

/** The "Explore" tab: search + list, no map — see CLAUDE.md routing notes. */
export default function ExploreListScreen() {
  const location = useLocation()
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setLoading(true)
    const handle = setTimeout(() => {
      listRestaurants({ q: query || undefined })
        .then((list) => {
          setRestaurants(list)
          setFailed(false)
        })
        .catch(() => setFailed(true))
        .finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(handle)
  }, [query, attempt])

  return (
    <div className="restaurant-list-screen">
      <h1 className="restaurant-list-screen__title">Find affordable eats</h1>
      <InstallHint dismissible />
      <input
        className="restaurant-list-screen__search"
        type="text"
        placeholder="Search restaurants, cuisines, tags…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {loading && restaurants.length === 0 && (
        <p className="restaurant-list-screen__empty">Loading restaurants…</p>
      )}
      {failed && !loading && <LoadError what="restaurants" onRetry={() => setAttempt((n) => n + 1)} />}
      {!failed && !loading && restaurants.length === 0 && (
        <p className="restaurant-list-screen__empty">No restaurants match that search.</p>
      )}

      {restaurants.map((r) => (
        <RestaurantRow key={r.id} restaurant={r} backgroundLocation={location} />
      ))}

      <p className="restaurant-list-screen__suggest">
        Missing a spot?{' '}
        <Link to="/suggest" className="restaurant-list-screen__suggest-link">
          Suggest a restaurant
        </Link>
      </p>
    </div>
  )
}
