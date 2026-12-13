import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import {
  clearAlekaSessionCookie,
  getAlekaSession,
  setAlekaSessionCookie,
  verifyPassword,
} from '@/lib/aleka-auth'

export const dynamic = 'force-dynamic'

function cleanEnv(value: string | undefined): string {
  if (!value) return ''
  return value.trim().replace(/^["']|["']$/g, '').trim()
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function getTier1Accounts(): { username: string; password: string }[] {
  const candidates = [
    {
      username: cleanEnv(process.env.ALEKA_USERNAME || process.env.ALEKA_TIER1_USERNAME),
      password: cleanEnv(process.env.ALEKA_PASSWORD || process.env.ALEKA_TIER1_PASSWORD),
    },
    {
      username: cleanEnv(process.env.ALEKA_TIER1_USERNAME_2 || process.env.ALEKA_USERNAME_2),
      password: cleanEnv(process.env.ALEKA_TIER1_PASSWORD_2 || process.env.ALEKA_PASSWORD_2),
    },
  ]

  return candidates.filter((acc) => acc.username.length > 0 && acc.password.length > 0)
}

export async function GET() {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          username: session.username,
          role: session.role,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    console.error('GET /api/aleka/auth error:', err)
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const username = String(body?.username || '').trim()
    const password = String(body?.password || '').trim()

    if (!username || !password) {
      return NextResponse.json(
        { authenticated: false, error: 'Username and password are required.' },
        { status: 400 }
      )
    }

    // 1. Check all configured Tier 1 accounts
    const tier1Accounts = getTier1Accounts()
    const matchedTier1 = tier1Accounts.find(
      (acc) =>
        acc.username.toLowerCase() === username.toLowerCase() &&
        safeEqual(acc.password, password)
    )

    if (matchedTier1) {
      const user = { username: matchedTier1.username, role: 'tier1' as const }
      const response = NextResponse.json({ authenticated: true, user })
      await setAlekaSessionCookie(response, user)
      return response
    }

    // 2. Check Tier 2 admins (Supabase)
    const { data: tier2Row, error: dbError } = await supabaseAdmin
      .from('aleka_admins')
      .select('id, username, password_hash')
      .ilike('username', username)
      .maybeSingle()

    if (dbError) {
      console.error('POST /api/aleka/auth Tier 2 lookup error:', dbError)
      return NextResponse.json(
        { authenticated: false, error: 'Authentication failed.' },
        { status: 500 }
      )
    }

    if (tier2Row && verifyPassword(password, tier2Row.password_hash)) {
      const user = { username: tier2Row.username, role: 'tier2' as const }
      const response = NextResponse.json({ authenticated: true, user })
      await setAlekaSessionCookie(response, user)
      return response
    }

    console.warn(
      'POST /api/aleka/auth failed login for:',
      username,
      '| Loaded Tier 1 usernames:',
      tier1Accounts.map((a) => `${a.username} (pwLen:${a.password.length})`)
    )

    return NextResponse.json(
      { authenticated: false, error: 'Invalid username or password.' },
      { status: 401 }
    )
  } catch (err) {
    console.error('POST /api/aleka/auth error:', err)
    return NextResponse.json(
      { authenticated: false, error: 'Sign-in failed.' },
      { status: 500 }
    )
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false, user: null })
  await clearAlekaSessionCookie(response)
  return response
}