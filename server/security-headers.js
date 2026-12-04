export function setSecurityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

  const path = req.path.replace(/\/+$/, '')
  const isApiRoute = path === '/api' || path.startsWith('/api/')
  const isFileAsset = /\/[^/]+\.[^/]+$/.test(path)
  if (!isApiRoute && !isFileAsset) {
    res.removeHeader('X-Frame-Options')
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://web.telegram.org https://webk.telegram.org https://webz.telegram.org"
    )
  } else {
    res.setHeader('X-Frame-Options', 'DENY')
  }

  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store')
  }
  next()
}
