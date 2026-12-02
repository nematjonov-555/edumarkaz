import { useEffect, useState } from 'react'
import { api } from './api.js'

const DEFAULT_SUPPORT_LINK = 'https://t.me/edumarkaz_support'

function isTelegramLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      ['t.me', 'telegram.me'].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname !== '/'
  } catch {
    return false
  }
}

export function useSupportTelegramLink() {
  const [supportLink, setSupportLink] = useState(DEFAULT_SUPPORT_LINK)

  useEffect(() => {
    let disposed = false
    const handleLinkUpdate = (event) => {
      const link = String(event.detail || '').trim()
      if (isTelegramLink(link)) setSupportLink(link)
    }

    window.addEventListener('edumarkaz:support-link-updated', handleLinkUpdate)
    api('/public/settings')
      .then(({ settings }) => {
        const configuredLink = String(settings?.supportTelegramLink || '').trim()
        if (disposed || !configuredLink) return
        if (isTelegramLink(configuredLink)) setSupportLink(configuredLink)
        else console.error('Invalid support Telegram link in public settings.')
      })
      .catch((error) => {
        if (!disposed) console.error('Could not load the support Telegram link.', error)
      })
    return () => {
      disposed = true
      window.removeEventListener('edumarkaz:support-link-updated', handleLinkUpdate)
    }
  }, [])

  return supportLink
}
