import { Link } from 'react-router-dom'

export default function Brand({ light = false, compact = false, to = '/' }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2.5">
      <img
        src="/edunur-logo.png?v=20261225"
        alt="EduNur"
        className="h-10 w-10 shrink-0 object-contain"
      />
      {!compact && (
        <span className={`brand-word font-display text-xl font-black tracking-tight ${light ? 'text-white' : 'text-slate-950'}`}>
          Edu<span className="brand-nur text-electric">Nur</span>
        </span>
      )}
    </Link>
  )
}
