function dateKey(date) {
  return date.toISOString().slice(0, 10)
}

export function revenueTrendSeries(payments, today = new Date()) {
  const currentDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
  const dailyTotals = new Map()
  const monthlyTotals = new Map()

  for (const payment of payments) {
    const paidAt = String(payment.paidAt || '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) continue

    const amount = Number(payment.amount || 0)
    dailyTotals.set(paidAt, (dailyTotals.get(paidAt) || 0) + amount)
    const month = paidAt.slice(0, 7)
    monthlyTotals.set(month, (monthlyTotals.get(month) || 0) + amount)
  }

  const weekly = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(currentDate)
    date.setUTCDate(currentDate.getUTCDate() - 6 + index)
    const key = dateKey(date)
    return { key, total: dailyTotals.get(key) || 0 }
  })

  const year = currentDate.getUTCFullYear()
  const month = currentDate.getUTCMonth()
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const monthly = Array.from({ length: daysInMonth }, (_, index) => {
    const date = new Date(Date.UTC(year, month, index + 1))
    const key = dateKey(date)
    return { key, total: dailyTotals.get(key) || 0 }
  })

  const yearly = Array.from({ length: 12 }, (_, monthIndex) => {
    const date = new Date(Date.UTC(year, monthIndex, 1))
    const key = date.toISOString().slice(0, 7)
    return { key, total: monthlyTotals.get(key) || 0 }
  })

  return { weekly, monthly, yearly }
}
