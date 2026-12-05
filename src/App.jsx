import { useEffect, useState } from 'react'
import {
  Monitor,
  ExternalLink,
  Briefcase,
  Info,
  CheckSquare,
  Square,
  Gamepad2,
  BookOpen,
  FolderOpen,
  FileText,
  Download,
  Flag,
  Send,
  Clock,
  ChevronDown,
  LogOut,
  LogIn,
  ShieldAlert,
  Shield,
  CheckCircle2,
  Star,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import { CHALLENGES, TOTAL_POINTS, RESOURCES } from './data/challenges'
import AuthModal from './components/AuthModal'
import LeaderboardModal from './components/LeaderboardModal'
import ResourceModal from './components/ResourceModal'
import AdminDashboard from './components/AdminDashboard'

const TARGET_URL = import.meta.env.VITE_TARGET_URL || 'https://target.gta6ctf.local'

function PalmIcon({ className = 'h-5 w-5 text-pink-400' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.5 21h-2l.7-9.2c-1.8.4-3.7 1.4-5.1 3l-1.4-1.3c1.6-1.8 3.8-3 6-3.5-2.1-.6-4.4-.4-6.4.6L3.4 9c2.5-1.3 5.4-1.5 8-.6-1.6-1.5-3.8-2.3-6.1-2.2l-.1-1.9c2.9-.1 5.7 1 7.6 3.1.9-2.2 2.7-3.9 5-4.8l.7 1.8c-1.9.7-3.3 2.2-4 4 2.3-.7 4.9-.5 7.1.7l-.9 1.7c-1.9-1-4.1-1.1-6.1-.4 2 .7 3.7 2 4.9 3.8l-1.6 1c-1.1-1.6-2.7-2.7-4.5-3.2L12.5 21z" />
    </svg>
  )
}

function SkylineSilhouette() {
  return (
    <svg viewBox="0 0 360 90" className="w-full h-20 text-[#070210]" preserveAspectRatio="none" aria-hidden="true">
      <path
        fill="currentColor"
        d="M0 90V68h18V45h16v23h10V34h22v34h12V52h18v16h14V26h24v42h15V48h20v20h16V30h22v38h14V55h18v13h16V38h20v30h15V42h24v26h18V50h22v18h26v22H0z"
      />
    </svg>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [previewGame, setPreviewGame] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [activeResource, setActiveResource] = useState(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  // Flag inputs & feedback per challenge ID
  const [flagInputs, setFlagInputs] = useState({})
  const [submittingId, setSubmittingId] = useState(null)
  const [feedback, setFeedback] = useState({})
  const [solvedIds, setSolvedIds] = useState(new Set())

  // Local interactive checklist state (syncs with captured flags)
  const [manualChecks, setManualChecks] = useState([false, false, false, false])

  // Countdown timer: 3 days, 22 hours, 17 mins, 9 secs
  const [secondsLeft, setSecondsLeft] = useState(3 * 86400 + 22 * 3600 + 17 * 60 + 9)

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Load Supabase session & user's solves
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      if (sessionUser) {
        loadUserSolves(sessionUser.id)
        checkAdminRole()
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (nextUser) {
        loadUserSolves(nextUser.id)
        checkAdminRole()
      } else {
        setIsAdmin(false)
        setSolvedIds(new Set())
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const checkAdminRole = async () => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('is_current_user_admin')
    if (!error) {
      setIsAdmin(Boolean(data))
    }
  }

  const loadUserSolves = async (userId) => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('solves')
      .select('challenge_id')
      .eq('user_id', userId)
    if (!error && data) {
      setSolvedIds(new Set(data.map((row) => row.challenge_id)))
    }
  }

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut()
    setUserMenuOpen(false)
    setIsAdmin(false)
    setPreviewGame(false)
    setSolvedIds(new Set())
    setFeedback({})
  }

  const handleSubmitFlag = async (e, challengeId) => {
    e.preventDefault()

    if (!isSupabaseConfigured || !supabase) {
      setFeedback((prev) => ({
        ...prev,
        [challengeId]: {
          ok: false,
          message: 'Configure Supabase (.env + schema.sql) to verify flags securely.',
        },
      }))
      return
    }

    if (!user) {
      setAuthModalOpen(true)
      return
    }

    const flagValue = (flagInputs[challengeId] || '').trim()
    if (!flagValue) {
      setFeedback((prev) => ({
        ...prev,
        [challengeId]: { ok: false, message: 'Enter a flag before submitting.' },
      }))
      return
    }

    setSubmittingId(challengeId)
    try {
      const { data, error } = await supabase.rpc('submit_flag', {
        p_challenge_id: challengeId,
        p_flag: flagValue,
      })

      if (error) throw error

      setFeedback((prev) => ({
        ...prev,
        [challengeId]: {
          ok: Boolean(data?.ok),
          message: data?.message || 'Submission processed.',
        },
      }))

      if (data?.ok) {
        setSolvedIds((prev) => new Set([...prev, challengeId]))
        setFlagInputs((prev) => ({ ...prev, [challengeId]: '' }))
      }
    } catch (err) {
      setFeedback((prev) => ({
        ...prev,
        [challengeId]: { ok: false, message: err.message || 'Verification error.' },
      }))
    } finally {
      setSubmittingId(null)
    }
  }

  const days = String(Math.floor(secondsLeft / 86400)).padStart(2, '0')
  const hours = String(Math.floor((secondsLeft % 86400) / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0')
  const seconds = String(secondsLeft % 60).padStart(2, '0')

  const earnedPoints = CHALLENGES.reduce(
    (sum, c) => (solvedIds.has(c.id) ? sum + c.points : sum),
    0
  )
  const wantedStars = solvedIds.size

  const displayName =
    user?.user_metadata?.username || user?.email?.split('@')[0] || 'KmrSec'

  if (user && isAdmin && !previewGame) {
    return (
      <AdminDashboard
        user={user}
        onPreviewGame={() => setPreviewGame(true)}
        onSignOut={handleSignOut}
      />
    )
  }

  const objectives = [
    { text: 'Recon the target and gather information.', autoDone: solvedIds.has(1) },
    { text: 'Find and exploit multiple vulnerabilities in the application.', autoDone: solvedIds.has(2) || solvedIds.has(3) },
    { text: 'Escalate your access and uncover hidden areas.', autoDone: solvedIds.has(4) },
    { text: 'Capture all 5 flags and submit them below.', autoDone: solvedIds.size === 5 },
  ]

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-pink-500/25 bg-[#0a0416]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <a href="#top" className="flex items-center gap-2 group">
            <PalmIcon className="h-5 w-5 text-pink-400 group-hover:text-cyan-400 transition-colors" />
            <span className="font-script text-lg tracking-wide text-white neon-text-pink">
              GTA6CTF
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-300">
            <a href="#challenge" className="hover:text-pink-400 transition-colors">
              Challenge
            </a>
            <a href="#resources" className="hover:text-pink-400 transition-colors">
              Resources
            </a>
            <a href="#rules" className="hover:text-pink-400 transition-colors">
              Rules
            </a>
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="hover:text-cyan-400 transition-colors cursor-pointer"
            >
              Leaderboard
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setPreviewGame(false)}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 transition-colors cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin Control</span>
              </button>
            )}

            <div className="relative">
              {user ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="flex items-center gap-2 rounded-lg border border-pink-500/35 bg-[#150a28] px-3 py-1.5 text-xs font-medium text-white hover:border-cyan-400/60 transition-colors cursor-pointer"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                    <span>{displayName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 rounded-lg border border-pink-500/30 bg-[#120822] p-1.5 shadow-xl">
                      <div className="px-3 py-2 text-[11px] text-slate-400 border-b border-white/10">
                        Score: <span className="text-cyan-400 font-semibold">{earnedPoints} pts</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-red-300 hover:bg-red-500/15 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-pink-500/40 bg-pink-600/20 px-3.5 py-1.5 text-xs font-semibold text-pink-200 hover:bg-pink-600/35 hover:text-white transition-all cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section id="top" className="relative overflow-hidden border-b-2 border-pink-500/45">
        <div
          className="absolute inset-0 bg-cover bg-center scale-[1.03]"
          style={{ backgroundImage: "url('/images/hero-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#080312]/55 via-[#18062a]/40 to-[#080312]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080312]/70 via-transparent to-[#080312]/55" />

        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:py-20 md:py-24 flex flex-col items-center text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-300/40 bg-black/55 px-3.5 py-1 font-hud text-[11px] font-bold uppercase tracking-[0.25em] text-orange-200 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-pink-400 animate-pulse" />
            Leonida • Vice Metro • 2026
          </div>

          <div className="relative inline-flex flex-col items-center select-none">
            <div className="gta-logo-text text-5xl sm:text-6xl md:text-7xl leading-[0.84] text-white lowercase">
              <div>grand</div>
              <div>theft</div>
              <div>auto</div>
            </div>

            <div className="-mt-2 flex items-center justify-center gap-3">
              <span className="gta6-vi-text text-7xl sm:text-8xl md:text-9xl leading-none tracking-tight">
                VI
              </span>
              <span className="font-script text-4xl sm:text-5xl md:text-6xl text-cyan-300 neon-text-cyan -rotate-6 inline-block">
                CTF
              </span>
            </div>
          </div>

          <p className="mt-3 font-hud text-sm sm:text-lg font-bold uppercase tracking-[0.22em] text-orange-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            A Web Exploitation Challenge
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main id="challenge" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        {!isSupabaseConfigured && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-200">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <strong>Supabase Auth &amp; RPC Ready:</strong> Add{' '}
                <code className="font-mono-code text-amber-100">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono-code text-amber-100">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono-code text-amber-100">.env</code> and run{' '}
                <code className="font-mono-code text-amber-100">supabase/schema.sql</code> to enable live sign-in and secure server-side flag verification.
              </span>
            </div>
          </div>
        )}

        {/* SET UP YOUR ENVIRONMENT */}
        <section className="neon-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5 font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white">
            <Monitor className="h-4 w-4 text-pink-400" />
            <span>Set Up Your Environment</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Access your isolated target environment and start the challenge.
          </p>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-cyan-500/25 bg-[#0b0618]/90 px-4 py-3.5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <span>Target Machine</span>
                  <Info className="h-3.5 w-3.5 text-pink-400" />
                </div>
                <p className="text-xs text-slate-400">
                  Your private GTA 6 web application (vulnerable).
                </p>
              </div>
            </div>

            <a
              href={TARGET_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/25 hover:from-cyan-400 hover:to-teal-300 transition-all"
            >
              <span>Open Target Website</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* 2-Column Main Section: Mission Briefing + Objectives | Challenge Info + Storyline */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-7">
            {/* MISSION BRIEFING */}
            <section className="neon-card rounded-xl p-5 sm:p-6">
              <div className="flex items-center gap-2.5 font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white mb-4">
                <Briefcase className="h-4 w-4 text-pink-400" />
                <span>Mission Briefing</span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-start">
                {/* Postcard */}
                <div className="sm:col-span-5 rounded-lg bg-gradient-to-b from-[#fff7ed] to-[#ffedd5] p-2.5 text-slate-900 shadow-xl -rotate-1 border border-orange-300/80">
                  <div className="flex items-center justify-between px-1 pb-1.5">
                    <span className="font-script text-sm text-pink-600 leading-none">
                      Welcome to GTA 6
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-orange-600">
                      Leonida
                    </span>
                  </div>
                  <div className="relative overflow-hidden rounded">
                    <img
                      src="/images/mission-postcard.jpg"
                      alt="GTA 6 Ocean View Neon Postcard"
                      className="h-40 w-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 rounded bg-black/65 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-cyan-300 backdrop-blur-xs">
                      OCEAN VIEW • LEONIDA KEYS
                    </div>
                  </div>
                </div>

                {/* Briefing Text */}
                <div className="sm:col-span-7 space-y-3 text-xs sm:text-[13px] leading-relaxed text-slate-300">
                  <p>
                    <strong className="text-white">Leonida (GTA 6)</strong> looks glamorous on the
                    surface, but beneath the neon palm lights, the city&apos;s network is rotting
                    with security flaws.
                  </p>
                  <p>
                    A leaked note from an insider hints that the{' '}
                    <span className="font-semibold text-pink-400">Riaz Cartel</span> is running a
                    digital operation through a web portal — hiding data, accounts and something far
                    more valuable.
                  </p>
                  <p>
                    Your mission is to breach their web infrastructure, raise your Wanted Level, and
                    capture all 5 flags before time runs out.
                  </p>
                </div>
              </div>
            </section>

            {/* YOUR OBJECTIVES */}
            <section className="neon-card rounded-xl p-5 sm:p-6">
              <div className="flex items-center gap-2.5 font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white mb-4">
                <CheckSquare className="h-4 w-4 text-pink-400" />
                <span>Your Objectives</span>
              </div>

              <ul className="space-y-2.5">
                {objectives.map((obj, idx) => {
                  const checked = obj.autoDone || manualChecks[idx]
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() =>
                          setManualChecks((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                        }
                        className="flex w-full items-center gap-3 text-left text-xs sm:text-[13px] text-slate-300 hover:text-white transition-colors cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-cyan-400" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-500" />
                        )}
                        <span className={checked ? 'line-through text-slate-400' : ''}>
                          {obj.text}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6 lg:col-span-5">
            {/* CHALLENGE INFO */}
            <section className="neon-card rounded-xl p-5 sm:p-6">
              <div className="flex items-center gap-2.5 font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white mb-4">
                <Info className="h-4 w-4 text-pink-400" />
                <span>Challenge Info</span>
              </div>

              <dl className="divide-y divide-pink-500/15 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-400">Category</dt>
                  <dd className="font-medium text-white">Web Exploitation</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-400">Difficulty</dt>
                  <dd className="font-medium text-white">Easy → Expert</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-400">Flags</dt>
                  <dd className="font-medium text-white">5</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-400">Estimated Time</dt>
                  <dd className="font-medium text-white">1 Hour</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-400">Points</dt>
                  <dd className="font-mono-code font-semibold text-cyan-400">
                    {TOTAL_POINTS.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </section>

            {/* STORYLINE */}
            <section className="neon-card relative overflow-hidden rounded-xl p-5 sm:p-6 pb-20">
              <div className="flex items-center gap-2.5 font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white mb-3">
                <Gamepad2 className="h-4 w-4 text-pink-400" />
                <span>Storyline</span>
              </div>
              <p className="relative z-10 text-xs sm:text-[13px] leading-relaxed text-slate-300">
                In the heart of GTA 6&apos;s neon underworld, a criminal syndicate is using a
                seemingly legit web portal to manage their operations. What looks like a simple
                business site is actually a gateway to their internal network. Exploit the
                vulnerabilities, escalate your access and uncover the hidden flags.
              </p>

              {/* Bottom Neon Palm Sunset Strip */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-pink-600/35 via-fuchsia-600/15 to-transparent flex items-end justify-between px-4 opacity-80">
                <PalmIcon className="h-14 w-14 text-[#090414]" />
                <PalmIcon className="h-16 w-16 text-[#090414]" />
              </div>
            </section>
          </div>
        </div>

        {/* 2-Column Secondary Section: Rules & Guidelines | Resources */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* RULES & GUIDELINES */}
          <section id="rules" className="neon-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wider text-white mb-4">
              <BookOpen className="h-4 w-4 text-pink-400" />
              <span>Rules &amp; Guidelines</span>
            </div>

            <ul className="space-y-2 text-xs sm:text-[13px] text-slate-300 list-disc pl-4 marker:text-pink-400">
              <li>This is an isolated, legal and educational environment.</li>
              <li>Do not attack any external systems.</li>
              <li>Each participant has a unique target instance.</li>
              <li>
                Flags are case-sensitive and follow the format:{' '}
                <code className="font-mono-code rounded bg-pink-500/15 px-1.5 py-0.5 text-pink-300">
                  GTA6CTF&#123;...&#125;
                </code>
              </li>
              <li>Use only the provided target and resources.</li>
              <li>Any form of dishonesty will lead to disqualification.</li>
            </ul>
          </section>

          {/* RESOURCES */}
          <section id="resources" className="neon-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wider text-white mb-4">
              <FolderOpen className="h-4 w-4 text-pink-400" />
              <span>Resources</span>
            </div>

            <div className="space-y-2.5">
              {RESOURCES.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => setActiveResource(res)}
                  className="flex w-full items-center justify-between rounded-lg border border-pink-500/20 bg-[#0b0618] px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-white transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-cyan-400" />
                    <span>{res.title}</span>
                  </span>
                  <Download className="h-4 w-4 text-slate-400" />
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* SUBMIT FLAGS */}
        <section className="neon-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <Flag className="h-4 w-4 text-pink-400" />
              <h2 className="font-hud text-sm sm:text-base font-bold uppercase tracking-wider text-white">
                Submit Flags
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1 text-amber-400" title="Wanted Level">
                <span className="text-slate-400 mr-1">Wanted Level:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-3.5 w-3.5 ${star <= wantedStars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                      }`}
                  />
                ))}
              </div>
              <div className="font-mono-code text-emerald-400 font-semibold">
                ${earnedPoints.toLocaleString()} / ${TOTAL_POINTS.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {CHALLENGES.map((ch) => {
              const isSolved = solvedIds.has(ch.id)
              const fb = feedback[ch.id]
              return (
                <div key={ch.id} className="space-y-1.5">
                  <form
                    onSubmit={(e) => handleSubmitFlag(e, ch.id)}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-pink-500/20 bg-[#0b0618]/90 p-2.5 sm:px-3.5"
                  >
                    <div className="sm:w-56 shrink-0 flex items-center gap-2 text-xs font-semibold text-slate-200">
                      {isSolved && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                      <span>{ch.label}</span>
                    </div>

                    <input
                      type="text"
                      value={flagInputs[ch.id] || ''}
                      onChange={(e) =>
                        setFlagInputs((prev) => ({ ...prev, [ch.id]: e.target.value }))
                      }
                      disabled={isSolved}
                      placeholder={isSolved ? 'Flag Captured' : ch.placeholder}
                      className="flex-1 rounded-md border border-pink-500/25 bg-[#120822] px-3 py-1.5 font-mono-code text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
                    />

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <span className="font-mono-code text-xs font-semibold text-cyan-400 w-16 text-right">
                        +{ch.points} pts
                      </span>

                      <button
                        type="submit"
                        disabled={isSolved || submittingId === ch.id}
                        className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-pink-600 to-fuchsia-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-pink-600/25 hover:from-pink-500 hover:to-fuchsia-500 disabled:opacity-45 transition-all cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        <span>{isSolved ? 'Solved' : submittingId === ch.id ? '...' : 'Submit'}</span>
                      </button>
                    </div>
                  </form>

                  {fb && (
                    <p
                      className={`px-2 text-[11px] ${fb.ok ? 'text-emerald-400' : 'text-pink-400'
                        }`}
                    >
                      {fb.message}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative mt-8 overflow-hidden border-t border-pink-500/25 bg-gradient-to-b from-[#130728] to-[#090312]">
        <div className="mx-auto flex max-w-6xl flex-col md:flex-row items-center justify-between gap-6 px-4 py-7 relative z-10">
          <div className="font-script text-2xl text-pink-400 neon-text-pink -rotate-3">
            GTA 6 CTF
          </div>

          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-300 mb-2">
              <Clock className="h-3.5 w-3.5 text-pink-400" />
              <span>Challenge Ends In</span>
            </div>
            <div className="flex items-center gap-2 font-mono-code text-2xl sm:text-3xl font-bold text-white tracking-wider">
              <div className="flex flex-col items-center">
                <span>{days}</span>
                <span className="text-[9px] font-sans font-normal tracking-widest text-slate-400">
                  DAYS
                </span>
              </div>
              <span className="text-pink-400 -mt-3">:</span>
              <div className="flex flex-col items-center">
                <span>{hours}</span>
                <span className="text-[9px] font-sans font-normal tracking-widest text-slate-400">
                  HOURS
                </span>
              </div>
              <span className="text-pink-400 -mt-3">:</span>
              <div className="flex flex-col items-center">
                <span>{minutes}</span>
                <span className="text-[9px] font-sans font-normal tracking-widest text-slate-400">
                  MINUTES
                </span>
              </div>
              <span className="text-pink-400 -mt-3">:</span>
              <div className="flex flex-col items-center">
                <span>{seconds}</span>
                <span className="text-[9px] font-sans font-normal tracking-widest text-slate-400">
                  SECONDS
                </span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-end gap-1 text-pink-500/30">
            <PalmIcon className="h-12 w-12" />
            <PalmIcon className="h-16 w-16" />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 opacity-60">
          <SkylineSilhouette />
        </div>
      </footer>

      {/* Modals */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(u) => {
          setUser(u)
          if (u) {
            loadUserSolves(u.id)
            checkAdminRole()
          }
        }}
      />
      <LeaderboardModal isOpen={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />
      <ResourceModal resource={activeResource} onClose={() => setActiveResource(null)} />
    </div>
  )
}
