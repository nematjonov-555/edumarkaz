import { useLanguage } from '../lib/language.jsx'

const MEDALS = {
  1: { label: 'Oltin', color: 'border-amber-600 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-amber-950' },
  2: { label: 'Kumush', color: 'border-slate-500 bg-gradient-to-br from-slate-100 via-slate-300 to-slate-500 text-slate-900' },
  3: { label: 'Bronza', color: 'border-orange-800 bg-gradient-to-br from-orange-200 via-orange-500 to-orange-800 text-orange-950' }
}

export default function RankMedal({ rank, className = '' }) {
  const { t } = useLanguage()
  const medal = MEDALS[Number(rank)]
  if (!medal) return null
  return (
    <span
      title={`${rank}-${t('o‘rin')} — ${t(medal.label)} ${t('medal')}`}
      className={`inline-grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-black leading-none shadow-sm ${medal.color} ${className}`}
    >
      {rank}
    </span>
  )
}
