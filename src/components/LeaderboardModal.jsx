import { useEffect, useState } from 'react'
import { X, Trophy, RefreshCw } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function LeaderboardModal({ isOpen, onClose }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)

  const fetchLeaderboard = async () => {
    if (!isSupabaseConfigured || !supabase) return
    setLoading(true)
    const { data, error } = await supabase.rpc('get_leaderboard')
    if (!error && data) {
      setRows(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (isOpen) {
      fetchLeaderboard()
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="neon-card relative w-full max-w-lg rounded-xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors"
          aria-label="Close leaderboard"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center justify-between mb-4 pr-8">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-bold tracking-wide uppercase text-white">Live Leaderboard</h2>
          </div>
          {isSupabaseConfigured && (
            <button
              onClick={fetchLeaderboard}
              className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>

        {!isSupabaseConfigured ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            Connect Supabase in <code className="text-pink-300">.env</code> to view live participant rankings.
          </p>
        ) : loading ? (
          <p className="text-sm text-slate-400 py-6 text-center">Loading rankings...</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No flags captured yet. Be the first operative on the board.</p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-pink-500/20">
            <table className="w-full text-left text-xs">
              <thead className="bg-pink-950/40 text-slate-300 uppercase">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Operative</th>
                  <th className="px-3 py-2.5 text-center">Flags</th>
                  <th className="px-3 py-2.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-500/10 bg-[#0b0618]">
                {rows.map((row, idx) => (
                  <tr key={row.username + idx} className="hover:bg-white/5">
                    <td className="px-3 py-2.5 font-mono-code text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-medium text-white">{row.username}</td>
                    <td className="px-3 py-2.5 text-center text-cyan-400">{row.flags_captured}/5</td>
                    <td className="px-3 py-2.5 text-right font-mono-code text-pink-400 font-semibold">
                      {row.total_points} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
