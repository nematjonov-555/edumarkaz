import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { useLanguage } from '../lib/language.jsx'
import { LuArrowLeft, LuVideo, LuCircleAlert, LuUsers, LuScreenShare, LuMic } from 'react-icons/lu'

function jitsiLink(code, displayName) {
  const slug = `EduNur-${String(code || '').replace(/[^a-zA-Z0-9]/g, '')}`
  const name = encodeURIComponent(displayName || 'Mehmon')
  return `https://meet.jit.si/${slug}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted=false&userInfo.displayName=${name}`
}

export default function LiveJoinPage() {
  const { code = '' } = useParams()
  const { t } = useLanguage()
  const [name, setName] = useState('')
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState('')

  const join = (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setError(t('Ismingizni kiriting.'))
      return
    }
    setError('')
    setJoined(true)
  }

  if (!code) {
    return (
      <div className="landing-bg flex min-h-screen items-center justify-center p-5">
        <div className="max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <LuCircleAlert className="mx-auto h-9 w-9 text-amber-300" />
          <p className="mt-4 text-lg font-extrabold text-white">{t('Xona kodi topilmadi')}</p>
          <p className="mt-2 text-sm text-white/50">{t('O‘qituvchidan to‘g‘ri jonli efir havolasini so‘rang.')}</p>
          <Link to="/" className="btn-primary mt-5 inline-flex"><LuArrowLeft className="h-4 w-4" />{t('Bosh sahifa')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="landing-bg min-h-screen">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Brand light to="/" />
          <div className="flex items-center gap-2 rounded-full border border-red-300/20 bg-red-500/10 px-3 py-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-300">{t('Jonli efir')}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-sky">{t('Onlayn dars')}</p>
            <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{t('Jonli darsga qo‘shiling')}</h1>
            <p className="mt-1 text-sm text-white/45">{t('Kamera, mikrofon va ekran namoyishi brauzer ichida ishlaydi.')}</p>
          </div>
          <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs font-bold tracking-widest text-sky">{code}</span>
        </div>

        {joined ? (
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-black shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2.5">
              <p className="text-[11px] font-semibold text-white/60">{t('Xonadasiz:')} {name}</p>
              <button type="button" onClick={() => setJoined(false)} className="text-[11px] font-bold text-red-300 hover:text-red-200">{t('Chiqish')}</button>
            </div>
            <iframe
              title={t('Jonli dars xonasi')}
              src={jitsiLink(code, name)}
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
              className="h-[600px] w-full border-0 bg-black sm:h-[680px]"
            />
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_.9fr]">
            <form onSubmit={join} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-7">
              <h2 className="text-lg font-extrabold text-white">{t('Ismingizni kiriting')}</h2>
              <p className="mt-1 text-xs leading-6 text-white/45">{t('O‘qituvchi sizni ismingiz bo‘yicha ko‘radi.')}</p>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('Ism va familiya')}
                className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white outline-none placeholder:text-white/25 focus:border-sky"
                autoFocus
              />
              {error && <p className="mt-2 text-xs font-semibold text-red-300">{error}</p>}
              <button type="submit" className="btn-primary mt-4 w-full justify-center"><LuVideo className="h-4 w-4" />{t('Darsga qo‘shilish')}</button>
              <Link to="/" className="mt-3 flex items-center justify-center gap-1 text-[11px] font-semibold text-white/40 hover:text-white"><LuArrowLeft className="h-3.5 w-3.5" />{t('Bosh sahifaga qaytish')}</Link>
            </form>
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-5 sm:p-7">
              <h3 className="text-sm font-extrabold text-white">{t('Darsda nimalar bor?')}</h3>
              <div className="mt-4 space-y-3">
                {[
                  { icon: LuVideo, title: 'Kamera va yuz', text: 'O‘z yuzingizni ko‘rsatib, o‘qituvchi bilan jonli muloqot qiling.' },
                  { icon: LuMic, title: 'Mikrofon', text: 'Savol bering yoki javob ayting.' },
                  { icon: LuScreenShare, title: 'Ekran namoyishi', text: 'O‘z ekraningizni o‘qituvchi va boshqalarga ulashing.' },
                  { icon: LuUsers, title: 'Birgalikda dars', text: 'Guruhdagi barcha o‘quvchilar bitta xonada.' }
                ].map((item) => (
                  <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky/10 text-sky"><item.icon className="h-4 w-4" /></span>
                    <div>
                      <p className="text-xs font-extrabold text-white">{t(item.title)}</p>
                      <p className="mt-0.5 text-[11px] leading-5 text-white/40">{t(item.text)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
