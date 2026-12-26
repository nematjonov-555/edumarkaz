import { lazy, Suspense, useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { bootstrapAuth, logout } from './store/authSlice.js'
import { Spinner } from './components/ui.jsx'
import { useLanguage } from './lib/language.jsx'
import { consoleUrl, isConsoleHost, isLocalHost, isRootHost, isStandaloneApp, isTenantHost } from './lib/appEnvironment.js'
import { useAmountsHidden } from './lib/amountVisibility.js'
import Brand from './components/Brand.jsx'
import AppShell from './components/AppShell.jsx'
import AiAssistant from './components/AiAssistant.jsx'
import AppLockGate from './components/AppLockGate.jsx'
import LandingPage from './pages/LandingPage.jsx'
import PricingPage from './pages/PricingPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import ReviewsPage from './pages/ReviewsPage.jsx'
import LegalPage from './pages/LegalPage.jsx'
import { FreeSignupPage, LoginPage, RegisterPage } from './pages/AuthPages.jsx'
import OwnerDashboard from './pages/OwnerDashboard.jsx'
import OwnerCompanies from './pages/OwnerCompanies.jsx'
import OwnerCompanyDetail from './pages/OwnerCompanyDetail.jsx'
import OwnerPayments from './pages/OwnerPayments.jsx'
import OwnerMessages from './pages/OwnerMessages.jsx'
import OwnerLearningCenterInquiries from './pages/OwnerLearningCenterInquiries.jsx'
import OwnerReports from './pages/OwnerReports.jsx'
import OwnerSettings from './pages/OwnerSettings.jsx'
import CompanyDashboard from './pages/CompanyDashboard.jsx'
import CompanyStudents from './pages/CompanyStudents.jsx'
import CompanyGroups from './pages/CompanyGroups.jsx'
import CompanyLeads from './pages/CompanyLeads.jsx'
import CompanyFinance from './pages/CompanyFinance.jsx'
import CompanyTeam from './pages/CompanyTeam.jsx'
import CompanyReports from './pages/CompanyReports.jsx'
import CompanyTasks from './pages/CompanyTasks.jsx'
import CompanySettings from './pages/CompanySettings.jsx'
import CompanyBranches from './pages/CompanyBranches.jsx'
import CompanyAttendance from './pages/CompanyAttendance.jsx'
import CompanyStudentStore from './pages/CompanyStudentStore.jsx'
import CompanyCertificates from './pages/CompanyCertificates.jsx'
import TeacherPanel from './pages/TeacherPanel.jsx'
import TeacherSettings from './pages/TeacherSettings.jsx'
import BillingPage from './pages/BillingPage.jsx'
const StudentPortal = lazy(() => import('./pages/StudentPortal.jsx'))
const ParentPortal = lazy(() => import('./pages/ParentPortal.jsx'))
const LiveJoinPage = lazy(() => import('./pages/LiveJoinPage.jsx'))
const LearningCenterMap = lazy(() => import('./pages/LearningCenterMap.jsx'))
const CompanyLearningCenterSettings = lazy(() => import('./components/CompanyLearningCenterSettings.jsx'))
import { LuArrowLeft, LuCircleAlert, LuHouse } from 'react-icons/lu'

function BootScreen() {
  const { t } = useLanguage()
  return (
    <div className="landing-bg flex min-h-screen flex-col items-center justify-center gap-5">
      <Brand light />
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
        <Spinner className="h-6 w-6 text-sky" />
      </div>
      <p className="text-xs font-semibold text-white/35">{t('Platforma yuklanmoqda...')}</p>
    </div>
  )
}

function PortalLoading() {
  const { t } = useLanguage()
  return (
    <div className="min-h-screen grid place-items-center bg-[#f5f7fb]">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-sm">
        <Spinner className="h-8 w-8 text-blue-600" />
        <p className="text-sm font-bold text-slate-600">{t('Yuklanmoqda...')}</p>
      </div>
    </div>
  )
}

function ExternalRedirect({ to }) {
  useEffect(() => {
    window.location.replace(to)
  }, [to])
  return <BootScreen />
}

function withoutLocale(pathname) {
  return pathname.replace(/^\/(uz|ru|en)(?=\/|$)/, '') || '/'
}

function RequireRole({ kind }) {
  const { account } = useSelector((state) => state.auth)
  const location = useLocation()
  if (!account) return <Navigate to="/kirish" replace />
  const isOwner = account.user?.role === 'owner'
  if (kind === 'owner' && !isOwner) return <Navigate to="/panel" replace />
  if (kind === 'teacher' && account.user?.role !== 'xodim') {
    return <Navigate to={isOwner ? '/owner' : '/panel'} replace />
  }
  if (kind === 'company' && isOwner) return <Navigate to="/owner" replace />
  if (kind === 'company' && account.user?.role === 'xodim' && withoutLocale(location.pathname) !== '/tolov') return <Navigate to="/oqituvchi" replace />
  return <Outlet />
}

function RequireActiveSubscription() {
  const { account } = useSelector((state) => state.auth)
  const canAccess = account?.subscription?.active && account.company?.status !== 'disabled'
  return canAccess ? <Outlet /> : <Navigate to="/tolov" replace />
}

function RequireCompanyBoss() {
  const { account } = useSelector((state) => state.auth)
  return account?.user?.role === 'boshliq' ? <Outlet /> : <Navigate to="/panel" replace />
}

function NotFound() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const home = !account ? '/' : account.user?.role === 'owner' ? '/owner' : '/panel'
  return (
    <div className="page-bg flex min-h-screen items-center justify-center p-5">
      <div className="card w-full max-w-lg p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-electric"><LuCircleAlert className="h-7 w-7" /></span>
        <p className="mt-5 text-5xl font-extrabold tracking-tight text-slate-900">404</p>
        <p className="mt-2 text-sm font-bold text-slate-700">{t('Sahifa topilmadi')}</p>
        <p className="mt-1 text-xs leading-6 text-slate-500">{t('Siz izlagan sahifa o‘chirilgan, ko‘chirilgan yoki manzil xato kiritilgan bo‘lishi mumkin.')}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to={home} className="btn-primary"><LuHouse className="h-4 w-4" />{t('Asosiy sahifa')}</Link>
          <Link to="/" className="btn-light"><LuArrowLeft className="h-4 w-4" />{t('Saytga qaytish')}</Link>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { booted, account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const location = useLocation()
  const standaloneApp = isStandaloneApp()
  const consoleHost = isConsoleHost()
  const rootHost = isRootHost()
  const tenantHost = isTenantHost()
  useAmountsHidden()

  useEffect(() => {
    dispatch(bootstrapAuth())
  }, [dispatch])

  useEffect(() => {
    if (consoleHost && booted && account && account.user?.role !== 'owner') {
      dispatch(logout())
    }
  }, [consoleHost, booted, account, dispatch])

  const telegramInitData = window.Telegram?.WebApp?.initData
  const studentPortalPath = withoutLocale(location.pathname)
  const ownerPath = studentPortalPath === '/owner' || studentPortalPath.startsWith('/owner/')
  if (rootHost && (ownerPath || studentPortalPath === '/kirish')) {
    return <Navigate to="/" replace />
  }
  if (rootHost && !isLocalHost() && studentPortalPath === '/royxatdan-otish') {
    return <ExternalRedirect to={consoleUrl(studentPortalPath)} />
  }
  if (tenantHost && ownerPath) {
    if (account?.user?.role === 'owner') {
      return <ExternalRedirect to={consoleUrl(studentPortalPath)} />
    }
    return <Navigate to={account ? (account.user?.role === 'xodim' ? '/oqituvchi' : '/panel') : '/kirish'} replace />
  }
  if (!consoleHost && telegramInitData && studentPortalPath !== '/oquvchi') {
    const locale = location.pathname.match(/^\/(uz|ru|en)(?=\/|$)/)?.[1]
    return <Navigate to={`${locale ? `/${locale}` : ''}/oquvchi${location.search}`} replace />
  }

  const skipBoot = ['/oquvchi', '/ota-ona'].includes(studentPortalPath)
  if (!booted && !skipBoot) return <BootScreen />

  if (consoleHost) {
    const allowed = studentPortalPath === '/kirish' || studentPortalPath === '/royxatdan-otish' || studentPortalPath === '/owner' || studentPortalPath.startsWith('/owner/')
    if (!allowed) {
      return <Navigate to={account?.user?.role === 'owner' ? '/owner' : '/kirish'} replace />
    }
  }

  const dedicatedPortalAssistant = ['/oquvchi', '/ota-ona'].includes(studentPortalPath)
  const assistantEndpoint = account?.user?.role === 'owner'
    ? '/owner/ai/chat'
    : account?.user && account.subscription?.active && account.company?.status !== 'disabled'
      ? '/company/ai/chat'
      : '/public/ai/chat'

  return (
    <>
      <Routes>
        <Route path="/:locale?" element={<Outlet />}>
        <Route index element={standaloneApp ? <Navigate to="/kirish" replace /> : <LandingPage />} />
        <Route path="narxlar" element={<PricingPage />} />
        <Route path="boglanish" element={<ContactPage />} />
        <Route path="xarita" element={<Suspense fallback={<BootScreen />}><LearningCenterMap /></Suspense>} />
        <Route path="fikrlar" element={<ReviewsPage />} />
        <Route path="kirish" element={<LoginPage />} />
        <Route path="royxatdan-otish" element={<RegisterPage />} />
        <Route path="bepul" element={<FreeSignupPage />} />
        <Route path="oferta" element={<LegalPage type="oferta" />} />
        <Route path="maxfiylik" element={<LegalPage type="maxfiylik" />} />
        <Route path="oquvchi" element={<Suspense fallback={<PortalLoading />}><StudentPortal /></Suspense>} />
        <Route path="ota-ona" element={<Suspense fallback={<PortalLoading />}><ParentPortal /></Suspense>} />
        <Route path="jonli/:code" element={<Suspense fallback={<BootScreen />}><LiveJoinPage /></Suspense>} />

        <Route element={<RequireRole kind="teacher" />}>
          <Route element={<RequireActiveSubscription />}>
            <Route path="oqituvchi" element={<TeacherPanel />} />
            <Route path="oqituvchi/vazifalar" element={<CompanyTasks teacherView />} />
            <Route path="oqituvchi/sozlamalar" element={<TeacherSettings />} />
          </Route>
        </Route>

        <Route element={<RequireRole kind="owner" />}>
          <Route element={<AppShell kind="owner" />}>
            <Route path="owner" element={<OwnerDashboard />} />
            <Route path="owner/markazlar" element={<OwnerCompanies />} />
            <Route path="owner/markazlar/:id" element={<OwnerCompanyDetail />} />
            <Route path="owner/tolovlar" element={<OwnerPayments />} />
            <Route path="owner/xabarlar" element={<OwnerMessages />} />
            <Route path="owner/xarita-arizalar" element={<OwnerLearningCenterInquiries />} />
            <Route path="owner/hisobot" element={<OwnerReports />} />
            <Route path="owner/sozlamalar" element={<OwnerSettings />} />
            <Route path="owner/settings" element={<Navigate to="/owner/sozlamalar" replace />} />
          </Route>
        </Route>

        <Route element={<RequireRole kind="company" />}>
          <Route element={<AppShell kind="company" />}>
            <Route element={<RequireActiveSubscription />}>
              <Route path="panel" element={<CompanyDashboard />} />
              <Route path="panel/oquvchilar" element={<CompanyStudents />} />
              <Route path="panel/guruhlar" element={<CompanyGroups />} />
              <Route path="panel/lidlar" element={<CompanyLeads />} />
              <Route path="panel/moliya" element={<CompanyFinance />} />
              <Route path="panel/oylik-tolov" element={<CompanyFinance monthlyOnly />} />
              <Route path="panel/jamoa" element={<CompanyTeam />} />
              <Route path="panel/vazifalar" element={<CompanyTasks />} />
              <Route path="panel/filiallar" element={<CompanyBranches />} />
              <Route path="panel/davomat" element={<CompanyAttendance />} />
              <Route path="panel/educoin-dokon" element={<CompanyStudentStore />} />
              <Route path="panel/sertifikatlar" element={<CompanyCertificates />} />
              <Route path="panel/hisobotlar" element={<CompanyReports />} />
              <Route path="panel/sozlamalar" element={<CompanySettings />} />
              <Route element={<RequireCompanyBoss />}>
                <Route path="panel/xarita" element={<Suspense fallback={<BootScreen />}><CompanyLearningCenterSettings view="map" /></Suspense>} />
                <Route path="panel/xarita-arizalar" element={<Suspense fallback={<BootScreen />}><CompanyLearningCenterSettings view="inquiries" /></Suspense>} />
              </Route>
            </Route>
            <Route path="tolov" element={<BillingPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      {!dedicatedPortalAssistant && (
        <AiAssistant
          key={`${assistantEndpoint}:${account?.user?.id || 'visitor'}`}
          endpoint={assistantEndpoint}
          cacheId={account?.user?.id || 'visitor'}
          pageContext={location.pathname}
        />
      )}
      <AppLockGate />
    </>
  )
}
