import { NextResponse } from 'next/server'
import { getAlekaSession, hashPassword } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/

async function requireTier1() {
  const session = await getAlekaSession()
  if (!session) {
    return {
      error: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }),
      session: null,
    }
  }
  if (session.role !== 'tier1') {
    return {
      error: NextResponse.json(
        { error: 'Only Tier 1 admins can manage admin accounts.' },
        { status: 403 }
      ),
      session: null,
    }
  }
  return { error: null, session }
}

async function listTier2Admins() {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('aleka_admins')
    .select('id, username, role, created_by, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return data ?? []
}

export async function GET() {
  try {
    const { error } = await requireTier1()
    if (error) return error

    const admins = await listTier2Admins()
    return NextResponse.json({ admins })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load admins.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const { error, session } = await requireTier1()
    if (error || !session) return error!

    const body = await request.json().catch(() => null)
    const username = String(body?.username ?? '').trim().toLowerCase()
    const password = String(body?.password ?? '')

    if (!USERNAME_PATTERN.test(username)) {
      return NextResponse.json(
        {
          error:
            'Username must be 3–32 characters using only letters, numbers, dots, underscores, or hyphens.',
        },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      )
    }

    const tier1Username = process.env.ALEKA_USERNAME?.trim().toLowerCase()
    if (tier1Username && username === tier1Username) {
      return NextResponse.json(
        { error: 'That username is reserved for the Tier 1 admin.' },
        { status: 409 }
      )
    }

    const supabase = getSupabaseAdmin()
    const passwordHash = hashPassword(password)

    const { error: insertError } = await supabase.from('aleka_admins').insert({
      username,
      password_hash: passwordHash,
      role: 'tier2',
      created_by: session.username,
    })

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json(
          { error: 'An admin with that username already exists.' },
          { status: 409 }
        )
      }
      throw new Error(insertError.message)
    }

    const admins = await listTier2Admins()
    return NextResponse.json({ admins }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to appoint admin.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { error } = await requireTier1()
    if (error) return error

    const body = await request.json().catch(() => null)
    const url = new URL(request.url)
    const id = String(body?.id ?? url.searchParams.get('id') ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Admin ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { error: deleteError } = await supabase
      .from('aleka_admins')
      .delete()
      .eq('id', id)

    if (deleteError) {
      throw new Error(deleteError.message)
    }

    const admins = await listTier2Admins()
    return NextResponse.json({ admins })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove admin.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}