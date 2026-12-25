import { useLanguage } from '../lib/language.jsx'

const MEDALS = {
  1: { label: 'Oltin', rankClass: 'rank-medal--gold' },
  2: { label: 'Kumush', rankClass: 'rank-medal--silver' },
  3: { label: 'Bronza', rankClass: 'rank-medal--bronze' }
}

export default function RankMedal({ rank, className = '' }) {
  const { t } = useLanguage()
  const medal = MEDALS[Number(rank)]
  if (!medal) return null
  return (
    <span
      title={`${rank}-${t('o‘rin')} — ${t(medal.label)} ${t('medal')}`}
      className={`rank-medal ${medal.rankClass} ${className}`}
    >
      <span className="rank-medal__shine" />
      <span className="rank-medal__number">{rank}</span>
    </span>
  )
}
