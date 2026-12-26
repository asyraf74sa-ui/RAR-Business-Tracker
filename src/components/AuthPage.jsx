import { useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, WalletCards } from 'lucide-react'
import { Button, Field } from './ui.jsx'

import Appearance from './Appearance.jsx'
import './auth.css'

export default function AuthPage({ onAuthenticate }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)
  const submitLock = useRef(false)

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setPassword('')
    setConfirmPassword('')
    setMessage(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (submitLock.current) return
    setMessage(null)

    if (!email.trim() || !email.includes('@')) {
      setMessage({ type: 'error', text: 'Enter a valid email address.' })
      return
    }
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' })
      return
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setMessage({ type: 'error', text: 'The passwords do not match.' })
      return
    }

    submitLock.current = true
    setLoading(true)
    try {
      const result = await onAuthenticate({ mode, email: email.trim(), password })
      if (result?.message) setMessage({ type: result.ok ? 'success' : 'error', text: result.message })
    } finally {
      submitLock.current = false
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-product">
        <img src="/favicon.svg" width="38" height="38" alt="" />
        <strong>RAR + MR</strong>
        <Appearance />
      </header>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card__heading">
            <p className="eyebrow">Private owner dashboard</p>
            <h1>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h1>
            <p>
              {mode === 'login'
                ? 'Sign in to your RAR + MR Business Tracker.'
                : 'Keep your Run a Restaurant and My Restaurant records in one private workspace.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'is-active' : ''}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'is-active' : ''}
              onClick={() => switchMode('signup')}
            >
              Create account
            </button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            <Field label="Email address">
              <div className="input-with-icon">
                <Mail size={18} />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </Field>
            <Field label="Password" hint={mode === 'signup' ? 'Use at least 6 characters.' : undefined}>
              <div className="input-with-icon">
                <LockKeyhole size={18} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
            {mode === 'signup' && (
              <Field label="Confirm password">
                <div className="input-with-icon">
                  <LockKeyhole size={18} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    minLength={6}
                  />
                </div>
              </Field>
            )}
            {message && (
              <div className={`form-message form-message--${message.type}`} role="alert">
                {message.text}
              </div>
            )}
            <Button type="submit" loading={loading} className="auth-submit">
              {mode === 'login' ? 'Sign in securely' : 'Create account'}
              <ArrowRight size={18} />
            </Button>
          </form>

          <div className="auth-trust">
            <CheckCircle2 size={16} />
            <span>
              Authentication is handled by Supabase.{' '}
              This app does not save your password in its business database.
            </span>
          </div>
        </div>
      </main>

      <section className="auth-art">
        <span>
          <WalletCards size={25} /> Business Tracker
        </span>
        <div>
          <h2>
            Two businesses.
            <br />
            One wallet.
          </h2>
          <p>Run a Restaurant &amp; My Restaurant</p>
        </div>
      </section>
    </div>
  )
}
