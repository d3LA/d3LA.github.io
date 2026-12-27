import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <>
      <p className="kicker">404</p>
      <h1>Page not found</h1>
      <p className="lede">That route is not on this site.</p>
      <p>
        <Link to="/">Back to About</Link>
      </p>
    </>
  )
}
