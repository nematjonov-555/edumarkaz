import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const url = new URL(process.env.EDUMARKAZ_APP_URL || 'https://edunur.duckdns.org/uz/kirish')
if (url.protocol !== 'https:' || url.username || url.password) {
  throw new Error('EDUMARKAZ_APP_URL must be an HTTPS URL without embedded credentials.')
}
await fs.mkdir(path.join(root, 'desktop'), { recursive: true })
await fs.writeFile(path.join(root, 'desktop', 'app-url.json'), JSON.stringify({ url: url.href }, null, 2))
