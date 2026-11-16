import { toast } from 'sonner'

export function handleError(error, redirect = true) {
  const message = error?.message || 'Xatolik yuz berdi. Qayta urinib ko‘ring.'
  toast.error(message)
  if (redirect) {
    if (error?.status === 402 || error?.data?.code === 'SUBSCRIPTION_EXPIRED') {
      window.location.assign('/tolov')
    } else if (error?.status === 401) {
      localStorage.removeItem('edumarkaz_token')
      window.location.assign('/kirish')
    }
  }
  return message
}
