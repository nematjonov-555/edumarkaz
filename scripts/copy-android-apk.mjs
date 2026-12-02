import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
const destination = path.join(root, 'release', 'EduNur.apk')
await fs.mkdir(path.dirname(destination), { recursive: true })
await fs.copyFile(source, destination)
