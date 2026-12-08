import { useLanguage } from '../lib/language.jsx'

function Bar({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />
}

function StatCard() {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-3">
          <Bar className="h-3 w-24" />
          <Bar className="h-8 w-32 max-w-full" />
          <Bar className="h-3 w-20" />
        </div>
        <Bar className="h-10 w-10 shrink-0 rounded-xl" />
      </div>
    </div>
  )
}

function ListRow({ wide = false }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0">
      <Bar className="h-9 w-9 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Bar className={`h-3.5 ${wide ? 'w-3/5' : 'w-2/5'}`} />
        <Bar className="h-3 w-1/3" />
      </div>
      <Bar className="h-6 w-16 shrink-0 rounded-full" />
    </div>
  )
}

export default function PanelSkeleton({ kind = 'panel' }) {
  const { t } = useLanguage()
  return (
    <div role="status" aria-busy="true" aria-label={t('Yuklanmoqda...')} className="space-y-5 p-1 sm:p-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-3">
          <Bar className="h-3 w-28" />
          <Bar className="h-8 w-56 max-w-full" />
          <Bar className="h-3.5 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Bar className="h-10 w-24 rounded-xl" />
          <Bar className="h-10 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard />
        <StatCard />
        <StatCard />
        <StatCard />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <Bar className="h-4 w-36" />
            <Bar className="h-8 w-24 rounded-lg" />
          </div>
          <ListRow wide />
          <ListRow />
          <ListRow wide />
          <ListRow />
          <ListRow />
          <ListRow />
        </div>
        <div className="card space-y-5 p-5">
          <div className="space-y-3">
            <Bar className="h-4 w-32" />
            <Bar className="h-3 w-full" />
            <Bar className="h-3 w-4/5" />
          </div>
          <div className="flex items-center justify-center py-2">
            <div className="h-28 w-28 animate-pulse rounded-full border-[14px] border-slate-200/80" />
          </div>
          <div className="space-y-2">
            <Bar className="h-3 w-full" />
            <Bar className="h-3 w-3/4" />
            <Bar className="h-3 w-2/3" />
          </div>
          {kind === 'teacher' && (
            <div className="rounded-xl border border-slate-100 p-3">
              <Bar className="h-3 w-24" />
              <Bar className="mt-3 h-8 w-full rounded-lg" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
