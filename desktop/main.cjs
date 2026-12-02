const { app, BrowserWindow, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

function getAppUrl() {
  const configPath = path.join(__dirname, 'app-url.json')
  const { url } = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:') throw new Error('EduNur requires an HTTPS app URL.')
  return parsed
}

function createWindow() {
  const appUrl = getAppUrl()
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 360,
    minHeight: 640,
    title: 'EduNur',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url)
      if (['https:', 'http:'].includes(target.protocol)) shell.openExternal(url)
    } catch {
      return { action: 'deny' }
    }
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    let target
    try {
      target = new URL(url)
    } catch {
      event.preventDefault()
      return
    }
    if (target.origin !== appUrl.origin) {
      event.preventDefault()
      if (['https:', 'http:'].includes(target.protocol)) shell.openExternal(url)
    }
  })
  window.loadURL(appUrl.href)
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
