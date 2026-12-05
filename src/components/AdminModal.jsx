import { useEffect, useState } from 'react'
import {
  X,
  Shield,
  Users,
  KeyRound,
  Activity,
  Trash2,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { CHALLENGES } from '../data/challenges'

export default function AdminModal({ isOpen, onClose, onDataChanged }) {
  const [tab, setTab] = useState('participants')
  const [participants, setParticipants] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState(null)
  const [flagDrafts, setFlagDrafts] = useState({})
  const [savingFlagId, setSavingFlagId] = useState(null)

  const loadAdminData = async () => {
    if (!supabase) return
    setLoading(true)
    setStatusMsg(null)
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
    if (isOpen) {
      loadAdminData()
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleResetUser = async (userId, username) => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('admin_reset_user_solves', { p_user_id: userId })
    if (error || !data?.ok) {
      setStatusMsg({ ok: false, text: error?.message || data?.message || 'Reset failed.' })
      return
    }
    setStatusMsg({ ok: true, text: `Cleared scores for ${username}.` })
    await loadAdminData()
    onDataChanged?.()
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
    onDataChanged?.()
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
    onDataChanged?.()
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="neon-card relative flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors cursor-pointer"
          aria-label="Close admin portal"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pr-8 mb-4">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-pink-400" />
            <div>
              <h2 className="text-base sm:text-lg font-bold uppercase tracking-wider text-white">
                GTA6CTF Admin Portal
              </h2>
              <p className="text-[11px] text-slate-400">
                Protected by Supabase RLS &amp; SECURITY DEFINER admin checks
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-pink-500/20 pb-3 mb-4">
          <button
            type="button"
            onClick={() => setTab('participants')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'participants'
                ? 'bg-pink-600 text-white'
                : 'bg-[#0b0618] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Participants ({participants.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('flags')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'flags'
                ? 'bg-pink-600 text-white'
                : 'bg-[#0b0618] text-slate-300 hover:text-white'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Rotate Flags
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'logs'
                ? 'bg-pink-600 text-white'
                : 'bg-[#0b0618] text-slate-300 hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Submission Logs ({submissions.length})
          </button>
        </div>

        {statusMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto pr-1">
          {tab === 'participants' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All Scores
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-pink-500/20">
                <table className="w-full text-left text-xs">
                  <thead className="bg-pink-950/40 text-slate-300 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Handle</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5 text-center">Flags</th>
                      <th className="px-3 py-2.5 text-right">Score</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pink-500/10 bg-[#0b0618]">
                    {participants.map((p) => (
                      <tr key={p.user_id} className="hover:bg-white/5">
                        <td className="px-3 py-2.5 font-semibold text-white">{p.username}</td>
                        <td className="px-3 py-2.5 text-slate-400">{p.email}</td>
                        <td className="px-3 py-2.5 text-center text-cyan-400">
                          {p.flags_captured}/5
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-code text-emerald-400">
                          ${p.total_points}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleResetUser(p.user_id, p.username)}
                              className="rounded border border-amber-500/35 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                              title="Clear user's solves"
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(p.user_id, p.email)}
                              className="rounded border border-red-500/35 p-1 text-red-400 hover:bg-red-500/15 cursor-pointer"
                              title="Delete user account"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {participants.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          No registered participants yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'flags' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Enter a new flag below to re-hash it with bcrypt inside Postgres. Existing flags are
                never readable from the client.
              </p>
              {CHALLENGES.map((ch) => (
                <form
                  key={ch.id}
                  onSubmit={(e) => handleUpdateFlag(e, ch.id)}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-pink-500/20 bg-[#0b0618] p-3"
                >
                  <div className="sm:w-52 shrink-0">
                    <div className="text-xs font-semibold text-white">{ch.label}</div>
                    <div className="text-[11px] text-slate-400">{ch.mission}</div>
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
                    className="rounded-md bg-gradient-to-r from-pink-600 to-fuchsia-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-pink-500 hover:to-fuchsia-500 disabled:opacity-50 cursor-pointer"
                  >
                    {savingFlagId === ch.id ? 'Saving...' : 'Update Flag'}
                  </button>
                </form>
              ))}
            </div>
          )}

          {tab === 'logs' && (
            <div className="overflow-x-auto rounded-lg border border-pink-500/20">
              <table className="w-full text-left text-xs">
                <thead className="bg-pink-950/40 text-slate-300 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Operative</th>
                    <th className="px-3 py-2.5 text-center">Stage</th>
                    <th className="px-3 py-2.5 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-500/10 bg-[#0b0618]">
                  {submissions.map((log) => (
                    <tr key={log.id} className="hover:bg-white/5">
                      <td className="px-3 py-2 text-slate-400 font-mono-code text-[11px]">
                        {new Date(log.submitted_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-white">{log.username}</td>
                      <td className="px-3 py-2 text-center text-slate-300">
                        Flag {log.challenge_id}
                      </td>
                      <td className="px-3 py-2 text-right">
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
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                        No submissions logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
