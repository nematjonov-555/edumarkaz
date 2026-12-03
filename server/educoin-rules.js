export const DEFAULT_EDUCOIN_RULES = {
  grade: 1,
  homework: 1,
  attendance: 1,
  rankFirst: 5,
  rankSecond: 3,
  rankThird: 1,
  achievements: {
    'attendance-perfect': 20,
    excellent: 30,
    perfect: 40,
    'attendance-streak': 25,
    'ten-streak': 50,
    'group-champion': 60,
    'most-growth': 35,
    'top3-streak': 70,
    'rank-first-streak': 100,
    'iron-discipline': 55,
    'knowledge-master': 45,
    'homework-hero': 30,
    'perfect-marathon': 65,
    'growth-master': 40,
    'top3-club': 50
  }
}

const ACHIEVEMENT_KEYS = Object.keys(DEFAULT_EDUCOIN_RULES.achievements)
const RULE_KEYS = ['grade', 'homework', 'attendance', 'rankFirst', 'rankSecond', 'rankThird']

function clampRule(value, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.max(0, Math.min(10000, Math.round(number)))
}

export function companyEducoinRules(company) {
  const saved = company?.educoinRules || {}
  const rules = {
    ...DEFAULT_EDUCOIN_RULES,
    achievements: { ...DEFAULT_EDUCOIN_RULES.achievements }
  }
  for (const key of RULE_KEYS) {
    rules[key] = clampRule(saved[key], DEFAULT_EDUCOIN_RULES[key])
  }
  for (const key of ACHIEVEMENT_KEYS) {
    rules.achievements[key] = clampRule(saved?.achievements?.[key], DEFAULT_EDUCOIN_RULES.achievements[key])
  }
  return rules
}

export function sanitizeEducoinRules(input) {
  const source = input && typeof input === 'object' ? input : {}
  const next = {}
  for (const key of RULE_KEYS) {
    if (source[key] !== undefined) next[key] = clampRule(source[key], DEFAULT_EDUCOIN_RULES[key])
  }
  if (source.achievements && typeof source.achievements === 'object') {
    next.achievements = {}
    for (const key of ACHIEVEMENT_KEYS) {
      if (source.achievements[key] !== undefined) {
        next.achievements[key] = clampRule(source.achievements[key], DEFAULT_EDUCOIN_RULES.achievements[key])
      }
    }
  }
  return next
}

export function mergeEducoinRules(current, patch) {
  const base = companyEducoinRules({ educoinRules: current })
  const sanitized = sanitizeEducoinRules(patch)
  return {
    ...base,
    ...sanitized,
    achievements: { ...base.achievements, ...(sanitized.achievements || {}) }
  }
}
