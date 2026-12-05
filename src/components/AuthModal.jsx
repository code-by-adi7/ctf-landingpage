import { useState } from 'react'
import { X, ShieldCheck, Mail, Lock, User, AlertCircle } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'signup') {
        const cleanUsername = username.trim() || email.split('@')[0]
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: cleanUsername },
          },
        })
        if (signUpError) throw signUpError

        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            username: cleanUsername,
          })
        }

        if (data.session) {
          onAuthSuccess?.(data.session.user)
          onClose()
        } else {
          setInfo('Check your email to confirm your account, then sign in.')
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) throw signInError
        onAuthSuccess?.(data.user)
        onClose()
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="neon-card relative w-full max-w-md rounded-xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <ShieldCheck className="h-6 w-6 text-pink-400" />
          <h2 className="text-lg font-bold tracking-wide uppercase text-white">
            {mode === 'signin' ? 'Participant Sign In' : 'Register Operative'}
          </h2>
        </div>
        <p className="text-xs text-slate-400 mb-5">
          Authenticated via Supabase Auth. Flags are verified server-side using salted hashes and RLS.
        </p>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-lg border border-cyan-500/40 bg-cyan-950/40 p-3 text-xs text-cyan-200">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Hacker Handle</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ghost"
                  required
                  className="w-full rounded-lg border border-pink-500/30 bg-[#0b0618] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ghost@gta6ctf.local"
                required
                className="w-full rounded-lg border border-pink-500/30 bg-[#0b0618] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                className="w-full rounded-lg border border-pink-500/30 bg-[#0b0618] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-gradient-to-r from-pink-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-pink-600/30 hover:from-pink-500 hover:to-fuchsia-500 disabled:opacity-50 transition-all cursor-pointer"
          >
            {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-400">
          {mode === 'signin' ? (
            <>
              New to GTA6CTF?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup')
                  setError('')
                  setInfo('')
                }}
                className="text-cyan-400 hover:underline cursor-pointer"
              >
                Register here
              </button>
            </>
          ) : (
            <>
              Already registered?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setError('')
                  setInfo('')
                }}
                className="text-cyan-400 hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
