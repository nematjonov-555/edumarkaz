export const TENANT_BASE_DOMAIN = String(process.env.TENANT_BASE_DOMAIN || 'edunur.duckdns.org')
  .trim()
  .toLowerCase()
  .replace(/^\.+|\.+$/g, '')

const RESERVED_TENANT_SLUGS = new Set([
  'api', 'app', 'console', 'ftp', 'mail', 'smtp', 'support', 'webmail', 'www'
])

const LATINIZE = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i',
  й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'i',
  ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h'
}

function hostName(req) {
  return String(req?.headers?.host || req?.hostname || '')
    .split(',')[0]
    .trim()
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
    .toLowerCase()
}

function isLocalHost(hostname) {
  return hostname === 'localhost' ||
    hostname === '::1' ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname)
}

export function tenantRequestHost(req) {
  const hostname = hostName(req)
  if (!hostname) return { kind: 'local', hostname: '' }
  if (hostname === TENANT_BASE_DOMAIN) return { kind: 'root', hostname }
  if (hostname === `console.${TENANT_BASE_DOMAIN}`) return { kind: 'console', hostname }
  if (isLocalHost(hostname)) return { kind: 'local', hostname }
  const suffix = `.${TENANT_BASE_DOMAIN}`
  if (!hostname.endsWith(suffix)) return { kind: 'unknown', hostname }
  const slug = hostname.slice(0, -suffix.length)
  if (!slug || slug.includes('.')) return { kind: 'unknown', hostname }
  return { kind: 'tenant', hostname, slug }
}

export function tenantSlugFromName(name) {
  const normalized = String(name || '')
    .trim()
    .toLocaleLowerCase()
    .replace(/[а-яёўқғҳ]/g, (letter) => LATINIZE[letter] ?? letter)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/g, '')
  return normalized || 'markaz'
}

export function isValidTenantSlug(value) {
  const slug = String(value || '').toLowerCase()
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug) &&
    !RESERVED_TENANT_SLUGS.has(slug)
}

export function uniqueTenantSlug(companies, name) {
  const used = new Set((companies || []).map((company) => String(company.tenantSlug || '').toLowerCase()).filter(Boolean))
  const base = tenantSlugFromName(name)
  const safeBase = RESERVED_TENANT_SLUGS.has(base) ? `${base}-center` : base
  let candidate = safeBase
  let suffix = 2
  while (used.has(candidate)) {
    const tail = `-${suffix}`
    candidate = `${safeBase.slice(0, 63 - tail.length).replace(/-+$/g, '')}${tail}`
    suffix += 1
  }
  return candidate
}

export function tenantLoginUrl(slug) {
  return `https://${slug}.${TENANT_BASE_DOMAIN}/kirish`
}
