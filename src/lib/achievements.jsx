import {
  LuCalendarCheck, LuStar, LuAward, LuFlame, LuZap, LuTrendingUp, LuTrophy,
  LuCrown, LuMedal, LuShieldCheck, LuTarget, LuGem, LuSparkles, LuRocket
} from 'react-icons/lu'

export const ACHIEVEMENT_ICONS = {
  calendar: LuCalendarCheck,
  star: LuStar,
  award: LuAward,
  flame: LuFlame,
  zap: LuZap,
  trending: LuTrendingUp,
  trophy: LuTrophy,
  crown: LuCrown,
  medal: LuMedal,
  shield: LuShieldCheck,
  target: LuTarget,
  gem: LuGem,
  sparkles: LuSparkles,
  rocket: LuRocket
}

export const ACHIEVEMENT_LIST = [
  {
    id: 'attendance-perfect',
    title: 'Mukammal davomat',
    description: 'Oy davomida barcha darslarda qatnashing.',
    icon: 'calendar',
    coins: 20,
    tone: 'from-emerald-400/20 to-emerald-400/5 text-emerald-300 border-emerald-300/20'
  },
  {
    id: 'excellent',
    title: 'A’lochi',
    description: 'Oy davomida barcha baholar 9 va undan yuqori bo‘lsin.',
    icon: 'star',
    coins: 30,
    tone: 'from-amber-400/20 to-amber-400/5 text-amber-300 border-amber-300/20'
  },
  {
    id: 'perfect',
    title: 'Mukammal',
    description: 'Oy davomida barcha baholar 10 bo‘lsin.',
    icon: 'award',
    coins: 40,
    tone: 'from-violet-400/20 to-violet-400/5 text-violet-300 border-violet-300/20'
  },
  {
    id: 'attendance-streak',
    title: 'Feniks',
    description: '10 ta darsga ketma-ket qatnashing — olov kabi davom eting.',
    icon: 'flame',
    coins: 25,
    tone: 'from-orange-400/20 to-orange-400/5 text-orange-300 border-orange-300/20'
  },
  {
    id: 'ten-streak',
    title: '10 lar seriyasi',
    description: 'Ketma-ket 10 ta “10” baho oling.',
    icon: 'zap',
    coins: 50,
    tone: 'from-sky-400/20 to-sky-400/5 text-sky-300 border-sky-300/20'
  },
  {
    id: 'group-champion',
    title: 'Guruh chempioni',
    description: 'Oylik reytingda 1-o‘rinni egallang.',
    icon: 'trophy',
    coins: 60,
    tone: 'from-yellow-400/20 to-yellow-400/5 text-yellow-300 border-yellow-300/20'
  },
  {
    id: 'most-growth',
    title: 'Eng ko‘p o‘sgan',
    description: 'O‘tgan oyga nisbatan o‘rtacha bahoni yaxshilang.',
    icon: 'trending',
    coins: 35,
    tone: 'from-teal-400/20 to-teal-400/5 text-teal-300 border-teal-300/20'
  },
  {
    id: 'top3-streak',
    title: 'Zafar yo‘li',
    description: 'Ketma-ket 3 oy guruh reytingida kuchli uchlikdan joy oling.',
    icon: 'medal',
    coins: 70,
    tone: 'from-indigo-400/20 to-indigo-400/5 text-indigo-300 border-indigo-300/20'
  },
  {
    id: 'rank-first-streak',
    title: 'Taxt vorisi',
    description: 'Ketma-ket 3 oy guruh reytingida 1-o‘rinni egallang.',
    icon: 'crown',
    coins: 100,
    tone: 'from-amber-300/25 to-amber-500/5 text-amber-200 border-amber-300/30'
  },
  {
    id: 'iron-discipline',
    title: 'Temir iroda',
    description: '25 ta darsga ketma-ket qatnashing.',
    icon: 'shield',
    coins: 55,
    tone: 'from-slate-300/20 to-slate-400/5 text-slate-200 border-slate-300/20'
  },
  {
    id: 'knowledge-master',
    title: 'Bilim donishmandi',
    description: 'Bir oy ichida 30 ta 9 yoki undan yuqori baho oling.',
    icon: 'target',
    coins: 45,
    tone: 'from-blue-400/20 to-blue-400/5 text-blue-300 border-blue-300/20'
  },
  {
    id: 'homework-hero',
    title: 'Vazifa qahramoni',
    description: 'Bir oy ichida kamida 10 ta uy vazifasini topshiring.',
    icon: 'gem',
    coins: 30,
    tone: 'from-pink-400/20 to-pink-400/5 text-pink-300 border-pink-300/20'
  },
  {
    id: 'perfect-marathon',
    title: 'Mukammallik marafoni',
    description: 'Bir oy ichida 20 ta “10” baho oling.',
    icon: 'sparkles',
    coins: 65,
    tone: 'from-fuchsia-400/20 to-fuchsia-400/5 text-fuchsia-300 border-fuchsia-300/20'
  },
  {
    id: 'growth-master',
    title: 'Yuksalish ustasi',
    description: 'O‘tgan oyga nisbatan o‘rtacha bahoni 2 ballga yaxshilang.',
    icon: 'rocket',
    coins: 40,
    tone: 'from-cyan-400/20 to-cyan-400/5 text-cyan-300 border-cyan-300/20'
  },
  {
    id: 'top3-club',
    title: 'Sof top-3',
    description: 'Oylik reytingda kuchli uchlikka kiring.',
    icon: 'award',
    coins: 50,
    tone: 'from-lime-400/20 to-lime-400/5 text-lime-300 border-lime-300/20'
  }
]

export const LANDING_ACHIEVEMENT_IDS = [
  'rank-first-streak',
  'top3-streak',
  'group-champion',
  'perfect-marathon',
  'ten-streak',
  'most-growth',
  'attendance-perfect',
  'homework-hero'
]

export const DEFAULT_EDUCOIN_VALUES = {
  grade: 1,
  homework: 1,
  attendance: 1,
  rankFirst: 5,
  rankSecond: 3,
  rankThird: 1
}

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENT_LIST.map((item) => [item.id, item]))
const ACHIEVEMENT_BY_ICON = new Map(ACHIEVEMENT_LIST.map((item) => [item.icon, item]))

export function achievementMeta(item = {}) {
  return ACHIEVEMENT_BY_ID.get(item.id) || ACHIEVEMENT_BY_ICON.get(item.icon) || ACHIEVEMENT_LIST[0]
}

export function achievementCoins(item = {}) {
  const explicit = Number(item.coins)
  if (Number.isFinite(explicit)) return explicit
  return achievementMeta(item).coins
}

export function AchievementIcon({ icon, id, className = '' }) {
  const meta = id ? ACHIEVEMENT_BY_ID.get(id) : null
  const Icon = ACHIEVEMENT_ICONS[icon] || ACHIEVEMENT_ICONS[meta?.icon] || LuAward
  const resolvedId = id || meta?.id || ''
  const badgeKey = ({
    'attendance-perfect': 'emerald',
    excellent: 'blue',
    perfect: 'violet',
    'attendance-streak': 'orange',
    'ten-streak': 'sky',
    'group-champion': 'gold',
    'most-growth': 'violet',
    'top3-streak': 'gold',
    'rank-first-streak': 'gold',
    'iron-discipline': 'slate',
    'knowledge-master': 'blue',
    'homework-hero': 'gold',
    'perfect-marathon': 'violet',
    'growth-master': 'sky',
    'top3-club': 'gold'
  })[resolvedId] || 'slate'
  return (
    <span className={`achievement-badge achievement-badge--${badgeKey}`} aria-label={meta?.title || undefined}>
      <Icon className={className || 'h-5 w-5'} aria-hidden="true" />
    </span>
  )
}
