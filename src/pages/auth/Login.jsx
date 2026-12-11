import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { IS_ADMIN_ROLE } from '../../lib/firestoreSchema'
import { getFirstPermittedAdminPath } from '../../lib/permissions'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { WwiLogo } from '../../components/common/WwiLogo'
import { ShieldCheck, ArrowRight, AlertCircle, ExternalLink, ArrowLeft } from 'lucide-react'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const { login, user, userProfile, isStaff, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  // Redirect already-authenticated users strictly to their own dashboard
  useEffect(() => {
    if (!authLoading && user && userProfile) {
      if (IS_ADMIN_ROLE(userProfile.role) || isStaff) {
        navigate(getFirstPermittedAdminPath(userProfile), { replace: true })
      } else {
        navigate('/portal', { replace: true })
      }
    }
  }, [authLoading, user, userProfile, isStaff, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const loggedIn = await login(email, password)
      const staffLogin = IS_ADMIN_ROLE(loggedIn?.role) || Boolean(loggedIn?.isStaff)
      navigate(staffLogin ? getFirstPermittedAdminPath(loggedIn) : '/portal', { replace: true })
    } catch (err) {
      console.error('Sign-in error:', err)
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid credentials. Please verify your username, email, or password and try again.')
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed sign-in attempts. Please wait a few minutes or request password retrieval.')
      } else {
        setError(err.message || 'Authentication failed. Please check your credentials.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between py-10 px-4 sm:px-6 lg:px-8">
      {/* Top Header */}
      <div className="flex items-center justify-between max-w-md w-full mx-auto">
        <a
          href="https://wwi.org.in"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:opacity-85 transition"
          title="Visit Work Wizards Innovations Official Website"
        >
          <WwiLogo size="sm" title="Work Wizards Innovations" />
        </a>
        <Link
          to="/"
          className="text-xs text-wwi-muted hover:text-wwi-text transition flex items-center gap-1 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Overview
        </Link>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md w-full mx-auto my-8">
        <div className="border border-wwi-border rounded-xl p-8 bg-white shadow-sm">
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-wwi-text">
              Sign In to Your Workspace
            </h1>
            <p className="text-xs text-wwi-muted mt-1">
              Enter your assigned username or official email and password to open your portal.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Username or Official Email"
              type="text"
              required
              autoComplete="username"
              placeholder="Enter your username or email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-wwi-text">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-[11px] text-wwi-muted hover:text-wwi-text underline transition"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full mt-2 font-semibold"
            >
              Sign In <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-wwi-border flex items-center justify-between text-xs text-wwi-muted">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-neutral-500" />
              <span>Role-isolated unified portal</span>
            </div>
            <Link
              to="/forgot-password"
              className="text-[11px] text-neutral-500 hover:text-wwi-text transition"
            >
              Request Password Help →
            </Link>
          </div>
        </div>
      </div>

      {/* Footer with WWI official redirect */}
      <footer className="text-center text-xs text-wwi-muted space-y-1.5">
        <div className="flex items-center justify-center gap-1">
          <span>Built by</span>
          <a
            href="https://wwi.org.in"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-wwi-text hover:underline inline-flex items-center gap-1"
            title="Work Wizards Innovations Pvt Ltd (https://wwi.org.in)"
          >
            Work Wizards Innovations Pvt Ltd
            <ExternalLink className="w-3 h-3 text-neutral-400" />
          </a>
        </div>
        <div className="text-[11px] text-neutral-400">
          &copy; {new Date().getFullYear()} Work Wizards Innovations Pvt Ltd. All rights reserved.
        </div>
      </footer>
    </div>
  )
}
