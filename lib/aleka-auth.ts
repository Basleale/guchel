import crypto from 'crypto'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'

export type AlekaRole = 'tier1' | 'tier2'

export type AlekaSession = {
  username: string
  role: AlekaRole
  exp: number
}

const COOKIE_NAME = 'guchel_aleka_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 // 1 year (persistent until Sign Out)

function getSessionSecret(): string {
  return (
    process.env.ALEKA_SESSION_SECRET ||
    process.env.ALEKA_PASSWORD ||
    process.env.ALEKA_TIER1_PASSWORD ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'guchel-aleka-fallback-secret-change-me'
  )
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url')
}

function encodeSession(session: AlekaSession): string {
  const payloadB64 = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url')
  const sig = signPayload(payloadB64)
  return `${payloadB64}.${sig}`
}

function decodeSession(token: string | undefined): AlekaSession | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [payloadB64, sig] = parts
  const expectedSig = signPayload(payloadB64)

  const sigBuf = Buffer.from(sig, 'utf8')
  const expBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    if (
      !parsed ||
      typeof parsed.username !== 'string' ||
      (parsed.role !== 'tier1' && parsed.role !== 'tier2') ||
      typeof parsed.exp !== 'number'
    ) {
      return null
    }
    if (Date.now() > parsed.exp) return null
    return parsed as AlekaSession
  } catch {
    return null
  }
}

export async function getAlekaSession(): Promise<AlekaSession | null> {
  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get(COOKIE_NAME)?.value
    return decodeSession(raw)
  } catch {
    return null
  }
}

export async function setAlekaSessionCookie(
  response: NextResponse,
  user: { username: string; role: AlekaRole }
): Promise<void> {
  const session: AlekaSession = {
    username: user.username,
    role: user.role,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  }
  const token = encodeSession(session)

  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    expires: new Date(session.exp),
  })
}

export async function clearAlekaSessionCookie(response: NextResponse): Promise<void> {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  })
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false

  try {
    const keyBuf = Buffer.from(keyHex, 'hex')
    const derived = crypto.scryptSync(password, salt, keyBuf.length)
    if (keyBuf.length !== derived.length) return false
    return crypto.timingSafeEqual(keyBuf, derived)
  } catch {
    return false
  }
}