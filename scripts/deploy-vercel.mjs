import { execFileSync } from 'node:child_process'
import { lookup } from 'node:dns'
import { lookup as lookupAsync } from 'node:dns/promises'
import { isIP } from 'node:net'
import { get } from 'node:https'
import { fileURLToPath } from 'node:url'
import { writeArticleTimestampSnapshot } from '../docs/.vitepress/articleTimestamps.mjs'

const DEFAULT_API_URL = 'https://api.vercel.com'
const apiUrl = process.env.VERCEL_API_URL || DEFAULT_API_URL

/** Check API connectivity without sending credentials or disabling TLS verification. */
export function probeApi(url, connectHost) {
  return new Promise(resolve => {
    const request = get(new URL('/v2/user', url), {
      agent: false,
      ...(connectHost ? { lookup: (_hostname, options, callback) => {
        if (isIP(connectHost)) {
          const address = { address: connectHost, family: isIP(connectHost) }
          callback(null, options.all ? [address] : address.address, address.family)
        } else lookup(connectHost, options, callback)
      } } : {}),
    }, response => {
      response.resume()
      resolve([200, 401, 403].includes(response.statusCode))
    })
    const timeout = setTimeout(() => request.destroy(new Error('API connection timed out')), 8000)
    request.on('error', () => resolve(false))
    request.on('close', () => clearTimeout(timeout))
  })
}

/** Pin the default API to the exact address that passed the credential-free TLS probe. */
export async function selectConnection(url, probe = probeApi, resolve = lookupAsync, configured = process.env.VERCEL_API_CONNECT_ADDRESS) {
  if (url !== DEFAULT_API_URL) {
    if (await probe(url)) return undefined
  } else {
    if (configured && !isIP(configured)) throw new Error('VERCEL_API_CONNECT_ADDRESS must be an IP address.')
    if (configured && await probe(url, configured)) return configured

    const tried = new Set(configured ? [configured] : [])
    for (const host of [new URL(url).hostname, 'vercel.com']) {
      // A failed DNS lookup for one host must not prevent trying the other.
      const records = await resolve(host, { all: true }).catch(() => [])
      const addresses = [...new Set(records.map(({ address }) => address))].filter(address => !tried.has(address))
      addresses.forEach(address => tried.add(address))
      if (!addresses.length) continue
      try {
        return await Promise.any(addresses.map(async address => {
          if (await probe(url, address)) return address
          throw new Error('Vercel API probe failed')
        }))
      } catch {
        // No address in this group passed the probe.
      }
    }
  }
  throw new Error('Cannot reach the Vercel API over HTTPS; check network access before deploying.')
}

/** Deploy with the same API connection address verified by the preflight. */
export async function deployVercel() {
  const address = await selectConnection(apiUrl)
  const env = { ...process.env }
  if (address) {
    const preload = fileURLToPath(new URL('./vercel-network.cjs', import.meta.url))
    env.VERCEL_API_CONNECT_ADDRESS = address
    env.NODE_OPTIONS = `${env.NODE_OPTIONS || ''} --require=${JSON.stringify(preload)}`.trim()
    console.log('Using verified Vercel API address; API hostname and TLS verification are unchanged.')
  }
  const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
  // 源码上传不含 .git；Vercel CLI 不使用 .gitignore 筛选上传文件。
  const cleanup = writeArticleTimestampSnapshot(fileURLToPath(new URL('../', import.meta.url)))
  try {
    execFileSync(pnpm, ['dlx', 'vercel@50.8.1', '--api', apiUrl, '--prod', '--yes'], {
      stdio: 'inherit', env, shell: pnpm.endsWith('.cmd'),
    })
  } finally {
    cleanup()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await deployVercel()
