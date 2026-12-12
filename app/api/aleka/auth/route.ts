import { NextResponse } from 'next/server'
import {
  clearAlekaSessionCookie,
  getAlekaSession,
  setAlekaSessionCookie,
  verifyAdminCredentials,
} from '@/lib/aleka-auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null })
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        username: session.username,
        role: session.role,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Auth check failed.'
    return NextResponse.json(
      { authenticated: false, user: null, error: message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const username = String(body?.username ?? '').trim()
    const password = String(body?.password ?? '')

    if (!username || !password) {
      return NextResponse.json(
        { error: 'Please enter both username and password.' },
        { status: 400 }
      )
    }

    const user = await verifyAdminCredentials(username, password)
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      )
    }

    const response = NextResponse.json({
      authenticated: true,
      user: {
        username: user.username,
        role: user.role,
      },
    })

    setAlekaSessionCookie(response, user.username, user.role)
    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Login failed.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false, user: null })
  clearAlekaSessionCookie(response)
  return response
}