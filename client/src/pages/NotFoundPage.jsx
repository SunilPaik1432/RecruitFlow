import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <span className="not-found-code">404</span>
      <h1>Page not found</h1>
      <p>The page you’re looking for may have moved or is no longer available.</p>
      <Link className="button button-primary" to="/">Return to RecruitFlow</Link>
    </main>
  )
}
