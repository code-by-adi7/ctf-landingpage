import { X, FileText } from 'lucide-react'

export default function ResourceModal({ resource, onClose }) {
  if (!resource) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="neon-card relative w-full max-w-lg rounded-xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white transition-colors"
          aria-label="Close resource"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2 pr-8">
          <FileText className="h-5 w-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">{resource.title}</h2>
        </div>
        <p className="text-xs text-slate-400 mb-4">{resource.description}</p>

        <div className="space-y-2.5 rounded-lg border border-cyan-500/20 bg-[#0b0618] p-4 text-xs text-slate-200 leading-relaxed">
          {resource.content.map((line, i) => (
            <p key={i} className="font-mono-code text-[11px] sm:text-xs">
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}
