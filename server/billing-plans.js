export function billingPeriod(value) {
  return value === 'yearly' ? 'yearly' : 'monthly'
}

export function billingPlanAmount(db, plan, period = 'monthly') {
  const monthlyPrice = Math.max(0, Number(plan?.monthlyPrice || 0))
  if (billingPeriod(period) !== 'yearly') return monthlyPrice
  const discount = Math.min(100, Math.max(0, Number(db?.settings?.pricingYearlyDiscount || 0)))
  return Math.round((monthlyPrice * 12 * (1 - discount / 100)) / 1000) * 1000
}

export function findBillingPlan(db, planId) {
  const id = String(planId || '')
  if (!id) return null
  return (db?.settings?.pricingPlans || []).find((plan) => plan.id === id) || null
}

export function billingPlansForCompany(db, company) {
  const currentPlanId = company?.subscription?.planId || ''
  return (db?.settings?.pricingPlans || []).map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description || '',
    monthlyPrice: Math.max(0, Number(plan.monthlyPrice || 0)),
    yearlyPrice: billingPlanAmount(db, plan, 'yearly'),
    maxStudents: Number(plan.maxStudents ?? 0),
    maxTeachers: Number(plan.maxTeachers ?? 0),
    maxBranches: Number(plan.maxBranches ?? 0),
    features: Array.isArray(plan.features) ? plan.features.slice(0, 12) : [],
    popular: Boolean(plan.popular),
    badge: plan.badge || '',
    current: plan.id === currentPlanId
  }))
}
