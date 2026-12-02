import type { CapacitorConfig } from '@capacitor/cli'

const appUrl = process.env.EDUMARKAZ_APP_URL || 'https://edunur.duckdns.org/uz/kirish'
const appHost = new URL(appUrl)

if (appHost.protocol !== 'https:' || appHost.username || appHost.password) {
  throw new Error('EDUMARKAZ_APP_URL must use HTTPS.')
}

const config: CapacitorConfig = {
  appId: 'uz.edumarkaz.app',
  appName: 'EduNur',
  webDir: 'dist',
  server: {
    url: appUrl,
    cleartext: false,
    allowNavigation: [appHost.hostname]
  }
}

export default config
