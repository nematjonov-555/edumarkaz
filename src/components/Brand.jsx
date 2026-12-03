import { Link } from 'react-router-dom'

export default function Brand({ light = false, compact = false, to = '/' }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2.5">
      <img
        src="/edunur-app-icon.png"
        alt="EduNur"
        className="h-10 w-10 rounded-xl object-contain shadow-sm ring-1 ring-slate-200/70 transition-transform duration-300 group-hover:scale-105"
      />
      {!compact && (
        <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-950'}`}>
          Edu<span className="text-electric">Nur</span>
        </span>
      )}
    </Link>
  )
}
