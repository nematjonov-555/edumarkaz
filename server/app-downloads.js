import fs from 'node:fs/promises'
import path from 'node:path'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { ROOT_DIR } from './db.js'

const RELEASE_PREFIX = 'edunur-apps-'
const PACKAGES = {
  android: {
    filename: 'EduNur.apk',
    contentType: 'application/vnd.android.package-archive'
  },
  windows: {
    filename: 'EduNur-Setup.exe',
    contentType: 'application/octet-stream'
  }
}

function downloadError(message, status = 503) {
  const error = new Error(message)
  error.status = status
  return error
}

export function findReleaseAsset(releases, platform) {
  const packageInfo = PACKAGES[platform]
  if (!packageInfo || !Array.isArray(releases)) return null
  for (const release of releases) {
    if (release.draft || release.prerelease || !release.tag_name?.startsWith(RELEASE_PREFIX)) continue
    const asset = release.assets?.find((item) => item.name === packageInfo.filename)
    if (asset) return asset
  }
  return null
}

async function getGithubAsset(platform) {
  const repository = process.env.APP_DOWNLOAD_REPOSITORY || 'nematjonov-555/edumarkaz'
  const token = process.env.APP_DOWNLOAD_GITHUB_TOKEN
  if (!token) {
    throw downloadError('Ilova fayllarini yuklash uchun serverda APP_DOWNLOAD_GITHUB_TOKEN sozlanmagan.')
  }
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28'
  }
  const releasesResponse = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100`, { headers })
  if (!releasesResponse.ok) {
    throw downloadError('Ilova relizlarini GitHub’dan olib bo‘lmadi.', 502)
  }
  const releases = await releasesResponse.json()
  const asset = findReleaseAsset(releases, platform)
  if (!asset?.url) throw downloadError('Ilova fayli hali tayyor emas.', 404)

  const assetResponse = await fetch(asset.url, {
    headers: { ...headers, Accept: 'application/octet-stream' }
  })
  if (!assetResponse.ok || !assetResponse.body) {
    throw downloadError('Ilova faylini GitHub’dan yuklab bo‘lmadi.', 502)
  }
  return assetResponse
}

export async function streamAppDownload(platform, response) {
  const packageInfo = PACKAGES[platform]
  if (!packageInfo) throw downloadError('Noma’lum ilova turi.', 400)
  const downloadsDir = process.env.APP_DOWNLOAD_DIR || path.join(ROOT_DIR, 'app-downloads')
  const localFile = path.join(downloadsDir, packageInfo.filename)
  let localStat
  try {
    localStat = await fs.stat(localFile)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  response.setHeader('Content-Type', packageInfo.contentType)
  response.setHeader('Content-Disposition', `attachment; filename="${packageInfo.filename}"`)
  response.setHeader('Cache-Control', 'private, no-store')
  if (localStat?.isFile()) {
    response.setHeader('Content-Length', String(localStat.size))
    await pipeline(createReadStream(localFile), response)
    return
  }

  const assetResponse = await getGithubAsset(platform)
  const contentLength = assetResponse.headers.get('content-length')
  if (contentLength) response.setHeader('Content-Length', contentLength)
  await pipeline(Readable.fromWeb(assetResponse.body), response)
}
