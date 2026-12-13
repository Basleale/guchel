import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

export type PublicAssetVersionsPayload = {
  buildVersion: string
  files: Record<string, string>
}

const TRACKED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.ico',
  '.mp4',
  '.webm',
])

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm'])
const MAX_FULL_HASH_BYTES = 10 * 1024 * 1024 // 10 MB

let cachedProductionPayload: PublicAssetVersionsPayload | null = null

function getDeployFallbackVersion(): string {
  const raw =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    ''
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12)
  return clean || 'local'
}

function hashFile(fullPath: string, ext: string, stat: fs.Stats): string {
  const hash = crypto.createHash('sha256')

  // Videos or very large files: hash size + mtime + first/last 64 KB chunk for speed
  if (VIDEO_EXTENSIONS.has(ext) || stat.size > MAX_FULL_HASH_BYTES) {
    hash.update(`${stat.size}:${Math.floor(stat.mtimeMs)}`)
    try {
      const fd = fs.openSync(fullPath, 'r')
      try {
        const sampleSize = Math.min(65536, stat.size)
        const headBuf = Buffer.alloc(sampleSize)
        fs.readSync(fd, headBuf, 0, sampleSize, 0)
        hash.update(headBuf)

        if (stat.size > sampleSize) {
          const tailBuf = Buffer.alloc(sampleSize)
          fs.readSync(fd, tailBuf, 0, sampleSize, stat.size - sampleSize)
          hash.update(tailBuf)
        }
      } finally {
        fs.closeSync(fd)
      }
    } catch {
      // Size + mtime fallback is already hashed
    }
    return hash.digest('hex').slice(0, 12)
  }

  // Images & icons: hash full file bytes so replacing an image always busts cache
  try {
    const buffer = fs.readFileSync(fullPath)
    hash.update(buffer)
    return hash.digest('hex').slice(0, 12)
  } catch {
    hash.update(`${stat.size}:${Math.floor(stat.mtimeMs)}`)
    return hash.digest('hex').slice(0, 12)
  }
}

function scanPublicDir(
  baseDir: string,
  currentDir: string,
  out: Record<string, string>
): void {
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true })
  } catch {
    return
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const fullPath = path.join(currentDir, entry.name)

    if (entry.isDirectory()) {
      scanPublicDir(baseDir, fullPath, out)
      continue
    }

    if (!entry.isFile()) continue
    const ext = path.extname(entry.name).toLowerCase()
    if (!TRACKED_EXTENSIONS.has(ext)) continue

    try {
      const stat = fs.statSync(fullPath)
      const relPosix =
        '/' + path.relative(baseDir, fullPath).split(path.sep).join('/')
      out[relPosix] = hashFile(fullPath, ext, stat)
    } catch {
      // Skip unreadable file
    }
  }
}

export function getPublicAssetVersions(): PublicAssetVersionsPayload {
  const isProd = process.env.NODE_ENV === 'production'
  if (isProd && cachedProductionPayload) {
    return cachedProductionPayload
  }

  const publicDir = path.join(process.cwd(), 'public')
  const files: Record<string, string> = {}
  scanPublicDir(publicDir, publicDir, files)

  const deployFallback = getDeployFallbackVersion()
  const sortedKeys = Object.keys(files).sort()

  let buildVersion = deployFallback
  if (sortedKeys.length > 0) {
    const combined = crypto.createHash('sha256')
    combined.update(deployFallback)
    for (const key of sortedKeys) {
      combined.update(`${key}:${files[key]}|`)
    }
    buildVersion = combined.digest('hex').slice(0, 12)
  }

  const payload: PublicAssetVersionsPayload = {
    buildVersion,
    files,
  }

  if (isProd) {
    cachedProductionPayload = payload
  }

  return payload
}