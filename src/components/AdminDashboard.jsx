import { useEffect, useState } from 'react'
import {
  Shield,
  Users,
  KeyRound,
  Activity,
  Trash2,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Flag,
  Eye,
  LogOut,
  Star,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { CHALLENGES } from '../data/challenges'

export default function AdminDashboard({ user, onPreviewGame, onSignOut }) {
  const [tab, setTab] = useState('participants')
  const [participants, setParticipants] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState(null)
  const [flagDrafts, setFlagDrafts] = useState({})
  const [savingFlagId, setSavingFlagId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  const loadAdminData = async () => {
    if (!supabase) return
    setLoading(true)
    try {
      const [pRes, sRes] = await Promise.all([
        supabase.rpc('admin_list_participants'),
        supabase.rpc('admin_list_submissions'),
      ])
      if (pRes.error) throw pRes.error
      if (sRes.error) throw sRes.error
      setParticipants(pRes.data || [])
      setSubmissions(sRes.data || [])
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message || 'Failed to load admin data.' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAdminData()
    const interval = setInterval(loadAdminData, 15000)
    return () => clearInterval(interval)
  }, [])

  const handleResetUser = async (userId, username) => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('admin_reset_user_solves', { p_user_id: userId })
    if (error || !data?.ok) {
      setStatusMsg({ ok: false, text: error?.message || data?.message || 'Reset failed.' })
      return
    }
    setStatusMsg({ ok: true, text: `Cleared scores for ${username}.` })
    await loadAdminData()
  }

  const handleDeleteUser = async (userId, email) => {
    if (!supabase) return
    if (!window.confirm(`Delete participant ${email}? This cannot be undone.`)) return
    const { data, error } = await supabase.rpc('admin_delete_user', { p_user_id: userId })
    if (error || !data?.ok) {
      setStatusMsg({ ok: false, text: error?.message || data?.message || 'Delete failed.' })
      return
    }
    setStatusMsg({ ok: true, text: `Deleted ${email}.` })
    await loadAdminData()
  }

  const handleResetAll = async () => {
    if (!supabase) return
    if (!window.confirm('Clear ALL participant scores and submission logs?')) return
    const { data, error } = await supabase.rpc('admin_reset_all_solves')
    if (error || !data?.ok) {
      setStatusMsg({ ok: false, text: error?.message || data?.message || 'Reset failed.' })
      return
    }
    setStatusMsg({ ok: true, text: data.message })
    await loadAdminData()
  }

  const handleUpdateFlag = async (e, challengeId) => {
    e.preventDefault()
    if (!supabase) return
    const newFlag = (flagDrafts[challengeId] || '').trim()
    if (!newFlag) {
      setStatusMsg({ ok: false, text: 'Enter a new flag value first.' })
      return
    }
    setSavingFlagId(challengeId)
    const { data, error } = await supabase.rpc('admin_update_flag', {
      p_challenge_id: challengeId,
      p_new_flag: newFlag,
    })
    setSavingFlagId(null)
    if (error || !data?.ok) {
      setStatusMsg({ ok: false, text: error?.message || data?.message || 'Update failed.' })
      return
    }
    setFlagDrafts((prev) => ({ ...prev, [challengeId]: '' }))
    setStatusMsg({ ok: true, text: data.message })
  }

  const totalSolves = participants.reduce((sum, p) => sum + Number(p.flags_captured || 0), 0)
  const failedAttempts = submissions.filter((s) => !s.is_correct).length
  const filteredParticipants = participants.filter((p) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      (p.username || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="min-h-screen flex flex-col bg-[#090414] text-slate-100">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/25 bg-[#0a0416]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/10 text-cyan-300">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-script text-lg text-white neon-text-pink">GTA6CTF</span>
                <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Admin Control
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={onPreviewGame}
              className="inline-flex items-center gap-1.5 rounded-lg border border-pink-500/35 bg-pink-500/10 px-3 py-1.5 text-xs font-medium text-pink-200 hover:bg-pink-500/20 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Player View</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="neon-card rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Registered Participants</span>
              <Users className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 font-mono-code text-2xl font-bold text-white">
              {participants.length}
            </div>
          </div>

          <div className="neon-card rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Flags Captured</span>
              <Flag className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono-code text-2xl font-bold text-emerald-400">
              {totalSolves}
            </div>
          </div>

          <div className="neon-card rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Recent Failed Attempts</span>
              <Activity className="h-4 w-4 text-pink-400" />
            </div>
            <div className="mt-2 font-mono-code text-2xl font-bold text-pink-400">
              {failedAttempts}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('participants')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'participants'
                  ? 'bg-pink-600 text-white shadow-lg shadow-pink-600/25'
                  : 'neon-card text-slate-300 hover:text-white'
              }`}
            >
              <Users className="h-4 w-4" />
              Participants ({participants.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'logs'
                  ? 'bg-pink-600 text-white shadow-lg shadow-pink-600/25'
                  : 'neon-card text-slate-300 hover:text-white'
              }`}
            >
              <Activity className="h-4 w-4" />
              Live Submission Logs ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('flags')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'flags'
                  ? 'bg-pink-600 text-white shadow-lg shadow-pink-600/25'
                  : 'neon-card text-slate-300 hover:text-white'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Flag Control
            </button>
          </div>

          {tab === 'participants' && (
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by handle or email..."
                className="rounded-lg border border-pink-500/30 bg-[#120822] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Scores
              </button>
            </div>
          )}
        </div>

        {statusMsg && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
              statusMsg.ok
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : 'border-red-500/40 bg-red-950/30 text-red-200'
            }`}
          >
            {statusMsg.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Tab Panels */}
        <section className="neon-card rounded-xl p-5">
          {tab === 'participants' && (
            <div className="overflow-x-auto rounded-lg border border-pink-500/20">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-950/40 text-slate-300 uppercase">
                  <tr>
                    <th className="px-3.5 py-3">Operative</th>
                    <th className="px-3.5 py-3">Email</th>
                    <th className="px-3.5 py-3">Wanted Level</th>
                    <th className="px-3.5 py-3 text-right">Score</th>
                    <th className="px-3.5 py-3 text-right">Last Solve</th>
                    <th className="px-3.5 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-500/10 bg-[#0b0618]">
                  {filteredParticipants.map((p) => {
                    const stars = Number(p.flags_captured || 0)
                    return (
                      <tr key={p.user_id} className="hover:bg-white/5">
                        <td className="px-3.5 py-3 font-semibold text-white">{p.username}</td>
                        <td className="px-3.5 py-3 text-slate-400">{p.email}</td>
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                                }`}
                              />
                            ))}
                            <span className="ml-1.5 text-[11px] text-cyan-400 font-mono-code">
                              {stars}/5
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono-code font-semibold text-emerald-400">
                          ${p.total_points}
                        </td>
                        <td className="px-3.5 py-3 text-right text-slate-400 font-mono-code text-[11px]">
                          {p.last_solve ? new Date(p.last_solve).toLocaleTimeString() : '—'}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleResetUser(p.user_id, p.username)}
                              className="rounded border border-amber-500/35 px-2.5 py-1 text-[11px] text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(p.user_id, p.email)}
                              className="rounded border border-red-500/35 p-1 text-red-400 hover:bg-red-500/15 cursor-pointer"
                              title="Delete account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {filteredParticipants.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No participants match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'logs' && (
            <div className="overflow-x-auto rounded-lg border border-pink-500/20">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-950/40 text-slate-300 uppercase">
                  <tr>
                    <th className="px-3.5 py-3">Time</th>
                    <th className="px-3.5 py-3">Operative</th>
                    <th className="px-3.5 py-3">Email</th>
                    <th className="px-3.5 py-3 text-center">Stage</th>
                    <th className="px-3.5 py-3 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-500/10 bg-[#0b0618]">
                  {submissions.map((log) => (
                    <tr key={log.id} className="hover:bg-white/5">
                      <td className="px-3.5 py-2.5 text-slate-400 font-mono-code text-[11px]">
                        {new Date(log.submitted_at).toLocaleString()}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-white">{log.username}</td>
                      <td className="px-3.5 py-2.5 text-slate-400">{log.email}</td>
                      <td className="px-3.5 py-2.5 text-center text-slate-300">
                        Flag {log.challenge_id}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            log.is_correct
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-pink-500/20 text-pink-300'
                          }`}
                        >
                          {log.is_correct ? 'Captured' : 'Failed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {submissions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No submissions logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'flags' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Rotate any challenge flag below. New values are hashed with bcrypt server-side and
                immediately replace the active flag.
              </p>
              {CHALLENGES.map((ch) => (
                <form
                  key={ch.id}
                  onSubmit={(e) => handleUpdateFlag(e, ch.id)}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-pink-500/20 bg-[#0b0618] p-3"
                >
                  <div className="sm:w-56 shrink-0">
                    <div className="text-xs font-semibold text-white">{ch.label}</div>
                    <div className="text-[11px] text-slate-400">
                      {ch.mission} • ${ch.points}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={flagDrafts[ch.id] || ''}
                    onChange={(e) =>
                      setFlagDrafts((prev) => ({ ...prev, [ch.id]: e.target.value }))
                    }
                    placeholder="GTA6CTF{new_secret_flag}"
                    className="flex-1 rounded-md border border-pink-500/25 bg-[#120822] px-3 py-1.5 font-mono-code text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingFlagId === ch.id}
                    className="rounded-md bg-gradient-to-r from-pink-600 to-fuchsia-600 px-4 py-1.5 text-xs font-semibold text-white hover:from-pink-500 hover:to-fuchsia-500 disabled:opacity-50 cursor-pointer"
                  >
                    {savingFlagId === ch.id ? 'Saving...' : 'Update Flag'}
                  </button>
                </form>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
