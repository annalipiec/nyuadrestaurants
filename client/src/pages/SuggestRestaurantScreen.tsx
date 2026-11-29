import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import './AuthScreens.css'
import './SuggestRestaurantScreen.css'
import { useAuth } from '../context/AuthContext'
import { suggestRestaurant } from '../api/restaurants'
import RestaurantForm from '../components/RestaurantForm'

/**
 * Students suggest a restaurant; it stays hidden until the AD Bites team approves it
 * (AdminScreen). Admins' own additions go live straight away.
 */
export default function SuggestRestaurantScreen() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [done, setDone] = useState<{ name: string; live: boolean } | null>(null)

  const goBack = () => (location.key === 'default' ? navigate('/') : navigate(-1))

  if (loading) return null

  return (
    <div className="auth-screen suggest-screen">
      <button type="button" className="auth-screen__back suggest-screen__back" onClick={goBack}>
        ‹ Back
      </button>
      <h1 className="auth-screen__title">Suggest a restaurant</h1>
      <p className="auth-screen__subtitle">
        Know an affordable spot other students should try? Tell us about it — the AD Bites team checks every
        suggestion before it goes on the map.
      </p>

      {!user ? (
        <p className="suggest-screen__gate">
          <Link to="/login" className="auth-screen__link">
            Log in
          </Link>{' '}
          with your NYU email to suggest a restaurant.
        </p>
      ) : !user.email_verified ? (
        <p className="suggest-screen__gate">
          <Link to="/verify-email" className="auth-screen__link">
            Verify your email
          </Link>{' '}
          to suggest a restaurant.
        </p>
      ) : done ? (
        <div className="suggest-screen__done">
          <p className="suggest-screen__done-title">Thanks! {done.name} was sent.</p>
          <p className="auth-screen__subtitle">
            {done.live
              ? 'You’re on the AD Bites team, so it’s live on the map already.'
              : 'It’ll appear on the map once the AD Bites team approves it. You can check its status on your Profile.'}
          </p>
          <button type="button" className="auth-form__submit" onClick={() => setDone(null)}>
            Suggest another
          </button>
        </div>
      ) : (
        <RestaurantForm
          submitLabel="Send suggestion"
          onSubmit={async (values) => {
            const created = await suggestRestaurant(values)
            setDone({ name: created.name, live: created.verified })
          }}
        />
      )}
    </div>
  )
}
