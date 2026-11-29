import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import './AuthScreens.css'
import './SuggestRestaurantScreen.css'
import './EditRestaurantScreen.css'
import { useAuth } from '../context/AuthContext'
import { getRestaurant } from '../api/restaurants'
import { getShuttles } from '../api/shuttles'
import { removeRestaurant, updateRestaurant } from '../api/admin'
import { apiErrorMessage } from '../api/client'
import type { RawShuttleStop, Restaurant } from '../api/types'
import RestaurantForm from '../components/RestaurantForm'
import LoadError from '../components/LoadError'

/** AD Bites team only: edit a restaurant's details (live or pending), or remove it. */
export default function EditRestaurantScreen() {
  const { id } = useParams<{ id: string }>()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [stops, setStops] = useState<RawShuttleStop[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [removeError, setRemoveError] = useState('')
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!id || !user?.is_admin) return
    Promise.all([getRestaurant(id), getShuttles()])
      .then(([{ restaurant }, shuttles]) => {
        setRestaurant(restaurant)
        setStops(shuttles.stops)
      })
      .catch(() => setFailed(true))
  }, [id, user?.is_admin])

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (!user.is_admin) return <Navigate to={`/restaurants/${id}`} replace />

  const goBack = () => (location.key === 'default' ? navigate(`/restaurants/${id}`) : navigate(-1))

  async function remove() {
    if (!restaurant) return
    const ok = window.confirm(
      `Remove “${restaurant.name}” from AD Bites for good?\n\nIts dishes, likes and tips will be deleted too. This can't be undone.`,
    )
    if (!ok) return
    setRemoving(true)
    setRemoveError('')
    try {
      await removeRestaurant(restaurant.id)
      navigate('/explore', { replace: true })
    } catch (err) {
      setRemoveError(apiErrorMessage(err, 'Could not remove that restaurant.'))
      setRemoving(false)
    }
  }

  return (
    <div className="auth-screen suggest-screen">
      <button type="button" className="auth-screen__back suggest-screen__back" onClick={goBack}>
        ‹ Back
      </button>
      <h1 className="auth-screen__title">Edit restaurant</h1>
      {restaurant && !restaurant.verified && (
        <p className="auth-screen__subtitle">This is a pending suggestion — approve it on the Review screen.</p>
      )}

      {failed && <LoadError what="this restaurant" />}
      {!failed && (!restaurant || !stops) && <p className="auth-screen__subtitle">Loading…</p>}

      {restaurant && stops && (
        <>
          <RestaurantForm
            initial={{
              name: restaurant.name,
              cuisine: restaurant.cuisine,
              avg_meal_price_aed: restaurant.avg_meal_price_aed,
              lat: restaurant.lat,
              lng: restaurant.lng,
              getting_there_note: restaurant.getting_there_note,
              happy_hour_info: restaurant.happy_hour_info,
              description: restaurant.description,
              nearest_shuttle_stop_id: restaurant.nearest_shuttle_stop?.id ?? 'auto',
            }}
            stops={stops}
            submitLabel="Save changes"
            onSubmit={async (values) => {
              await updateRestaurant(restaurant.id, values)
              navigate(`/restaurants/${restaurant.id}`, { replace: true })
            }}
          />

          <section className="edit-danger">
            <h2 className="edit-danger__title">Remove restaurant</h2>
            <p className="edit-danger__text">
              For places that closed or shouldn't be listed. Deletes its dishes, likes and tips too.
            </p>
            {removeError && <p className="auth-form__error">{removeError}</p>}
            <button type="button" className="edit-danger__button" onClick={remove} disabled={removing}>
              {removing ? 'Removing…' : 'Remove from AD Bites'}
            </button>
          </section>
        </>
      )}
    </div>
  )
}
