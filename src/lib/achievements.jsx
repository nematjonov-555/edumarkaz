import {
  LuCalendarCheck, LuStar, LuAward, LuFlame, LuZap, LuTrendingUp, LuTrophy
} from 'react-icons/lu'

export const ACHIEVEMENT_ICONS = {
  calendar: LuCalendarCheck,
  star: LuStar,
  award: LuAward,
  flame: LuFlame,
  zap: LuZap,
  trending: LuTrendingUp,
  trophy: LuTrophy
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
  }
]

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENT_LIST.map((item) => [item.id, item]))
const ACHIEVEMENT_BY_ICON = new Map(ACHIEVEMENT_LIST.map((item) => [item.icon, item]))

export function achievementMeta(item = {}) {
  return ACHIEVEMENT_BY_ID.get(item.id) || ACHIEVEMENT_BY_ICON.get(item.icon) || ACHIEVEMENT_LIST[0]
}

export function achievementCoins(item = {}) {
  return achievementMeta(item).coins
}

export function AchievementIcon({ icon, id, className = '' }) {
  const meta = id ? ACHIEVEMENT_BY_ID.get(id) : null
  const Icon = ACHIEVEMENT_ICONS[icon] || ACHIEVEMENT_ICONS[meta?.icon] || LuAward
  return <Icon className={className} />
}
