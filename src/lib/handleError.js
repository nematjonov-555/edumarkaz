import { toast } from 'sonner'

export function handleError(error, redirect = true) {
  const message = error?.message || 'Xatolik yuz berdi. Qayta urinib ko‘ring.'
  toast.error(message)
  if (redirect) {
    const locale = ['uz', 'ru', 'en'].includes(document.documentElement.lang) ? document.documentElement.lang : 'uz'
    if (error?.status === 402 || error?.data?.code === 'SUBSCRIPTION_EXPIRED') {
      window.location.assign(`/${locale}/tolov`)
    } else if (error?.status === 401) {
      localStorage.removeItem('edumarkaz_token')
      window.location.assign(`/${locale}/kirish`)
    }
  }
  return message
}
