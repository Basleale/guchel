import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { getSupabaseAdmin } from './supabase'

export type AlekaRole = 'tier1' | 'tier2'

export type AlekaSession = {
  username: string
  role: AlekaRole
  exp: number
}

const SESSION_COOKIE_NAME = 'aleka_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

function getSigningSecret(): string {
  const explicit = process.env.ALEKA_SESSION_SECRET?.trim()
  if (explicit) return explicit

  const fallbackSeed = [
    process.env.ALEKA_PASSWORD || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '',
    'guchel-aleka-session',
  ].join('|')

  if (!process.env.ALEKA_PASSWORD) {
    throw new Error('Missing ALEKA_SESSION_SECRET or ALEKA_PASSWORD environment variable.')
  }

  return crypto.createHash('sha256').update(fallbackSeed).digest('hex')
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest()
  const hashB = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(hashA, hashB)
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, keyHex] = parts
  if (!salt || !keyHex) return false

  try {
    const derived = crypto.scryptSync(password, salt, 64)
    const keyBuf = Buffer.from(keyHex, 'hex')
    if (derived.length !== keyBuf.length) return false
    return crypto.timingSafeEqual(derived, keyBuf)
  } catch {
    return false
  }
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url')
}

export function createSessionToken(username: string, role: AlekaRole): string {
  const payload: AlekaSession = {
    username,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signPayload(encoded)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token: string | undefined): AlekaSession | null {
  if (!token) return null
  const dotIndex = token.indexOf('.')
  if (dotIndex <= 0) return null

  const encoded = token.slice(0, dotIndex)
  const signature = token.slice(dotIndex + 1)
  if (!encoded || !signature) return null

  try {
    const expectedSig = signPayload(encoded)
    if (!safeEqual(signature, expectedSig)) return null

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<AlekaSession>

    if (
      typeof parsed.username !== 'string' ||
      (parsed.role !== 'tier1' && parsed.role !== 'tier2') ||
      typeof parsed.exp !== 'number'
    ) {
      return null
    }

    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null
    }

    return {
      username: parsed.username,
      role: parsed.role,
      exp: parsed.exp,
    }
  } catch {
    return null
  }
}

export async function verifyAdminCredentials(
  rawUsername: string,
  password: string
): Promise<{ username: string; role: AlekaRole } | null> {
  const username = rawUsername.trim()
  if (!username || !password) return null

  const envUser = process.env.ALEKA_USERNAME?.trim()
  const envPass = process.env.ALEKA_PASSWORD

  if (envUser && envPass) {
    const userMatches = safeEqual(username.toLowerCase(), envUser.toLowerCase())
    const passMatches = safeEqual(password, envPass)
    if (userMatches && passMatches) {
      return { username: envUser, role: 'tier1' }
    }
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('aleka_admins')
    .select('username, password_hash, role')
    .eq('username', username.toLowerCase())
    .maybeSingle()

  if (error || !data) return null
  if (!verifyPassword(password, data.password_hash)) return null

  return {
    username: data.username,
    role: 'tier2',
  }
}

export async function getAlekaSession(): Promise<AlekaSession | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const session = verifySessionToken(token)
  if (!session) return null

  if (session.role === 'tier1') {
    const envUser = process.env.ALEKA_USERNAME?.trim()
    if (!envUser || !safeEqual(session.username.toLowerCase(), envUser.toLowerCase())) {
      return null
    }
    return session
  }

  const supabase = getSupabaseAdmin()
  const { data } = await supabase
    .from('aleka_admins')
    .select('id')
    .eq('username', session.username.toLowerCase())
    .maybeSingle()

  return data ? session : null
}

export function setAlekaSessionCookie(
  response: NextResponse,
  username: string,
  role: AlekaRole
): void {
  const token = createSessionToken(username, role)
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

export function clearAlekaSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}