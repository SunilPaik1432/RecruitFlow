import { Workflow } from 'lucide-react'

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <div className="auth-aside">
        <div className="auth-brand">
          <span className="brand-mark"><Workflow size={22} aria-hidden="true" /></span>
          <span>RecruitFlow</span>
        </div>
        <div className="auth-message">
          <span className="auth-overline">PEOPLE FIRST. PROCESS FORWARD.</span>
          <h1>Build the team that builds what’s next.</h1>
          <p>One clear view of every candidate, conversation, and opportunity.</p>
          <div className="auth-decoration" aria-hidden="true">
            <span className="decoration-orbit orbit-one" />
            <span className="decoration-orbit orbit-two" />
            <span className="decoration-node node-one" />
            <span className="decoration-node node-two" />
            <span className="decoration-node node-three" />
            <span className="decoration-center"><Workflow size={30} /></span>
          </div>
        </div>
        <div className="auth-aside-footer">A calmer way to hire.</div>
      </div>
      <section className="auth-content">
        <div className="auth-mobile-brand">
          <span className="brand-mark"><Workflow size={21} aria-hidden="true" /></span>
          <span>RecruitFlow</span>
        </div>
        <div className="auth-card">
          <span className="auth-card-kicker">YOUR RECRUITING WORKSPACE</span>
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          <div className="auth-form-footer">{footer}</div>
        </div>
        <p className="auth-legal">Secure workspace for your recruiting team</p>
      </section>
    </main>
  )
}
