import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { logTier2Activity } from '@/lib/tier2-log'

export const dynamic = 'force-dynamic'

const DEVICE_COOKIE_NAME = 'guchel_device_id'
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5 // 5 years

type DbReviewRow = {
  id: string
  name: string
  review: string
  is_hidden: boolean | null
  created_at: string
  device_id: string | null
  edit_token_hash: string | null
}

function sanitizeDeviceId(raw: unknown): string | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(trimmed)) return null
  return trimmed
}

function createDeviceId(): string {
  return `dev_${crypto.randomUUID().replace(/-/g, '')}`
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function safeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function setDeviceCookie(response: NextResponse, deviceId: string) {
  response.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DEVICE_COOKIE_MAX_AGE,
  })
}

function collectCandidateDeviceIds(
  request: NextRequest,
  bodyDeviceId?: unknown
): { cookieDeviceId: string | null; clientDeviceId: string | null; all: string[] } {
  const url = new URL(request.url)
  const cookieDeviceId = sanitizeDeviceId(request.cookies.get(DEVICE_COOKIE_NAME)?.value)
  const clientDeviceId = sanitizeDeviceId(
    bodyDeviceId ??
      request.headers.get('x-guchel-device-id') ??
      url.searchParams.get('deviceId')
  )
  const all = Array.from(
    new Set([cookieDeviceId, clientDeviceId].filter((v): v is string => Boolean(v)))
  )
  return { cookieDeviceId, clientDeviceId, all }
}

function isReviewOwner(
  row: Pick<DbReviewRow, 'device_id' | 'edit_token_hash'>,
  candidateDeviceIds: string[],
  rawToken?: unknown
): boolean {
  if (row.device_id) {
    for (const candidate of candidateDeviceIds) {
      if (safeEqual(row.device_id, candidate)) return true
    }
  }

  const token = String(rawToken ?? '').trim()
  if (token && row.edit_token_hash) {
    if (safeEqual(hashToken(token), row.edit_token_hash)) return true
  }

  return false
}

async function fetchPublicReviews(candidateDeviceIds: string[]) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, review, is_hidden, created_at, device_id')
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)

  const visible = ((data ?? []) as Omit<DbReviewRow, 'edit_token_hash'>[]).filter(
    (row) => !row.is_hidden
  )

  return visible
    .map((row, idx) => ({
      id: row.id,
      index: idx + 1,
      name: row.name,
      review: row.review,
      created_at: row.created_at,
      can_edit:
        Boolean(row.device_id) &&
        candidateDeviceIds.some((candidate) => safeEqual(row.device_id, candidate)),
    }))
    .reverse()
}

async function fetchAdminReviews() {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, review, is_hidden, created_at')
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Pick<
    DbReviewRow,
    'id' | 'name' | 'review' | 'is_hidden' | 'created_at'
  >[]

  return rows
    .map((row, idx) => ({
      id: row.id,
      index: idx + 1,
      name: row.name,
      review: row.review,
      is_hidden: Boolean(row.is_hidden),
      created_at: row.created_at,
    }))
    .reverse()
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const includeHidden = url.searchParams.get('includeHidden') === '1'

    if (includeHidden) {
      const session = await getAlekaSession()
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
      }
      const reviews = await fetchAdminReviews()
      return NextResponse.json({ reviews })
    }

    const { cookieDeviceId, clientDeviceId, all } = collectCandidateDeviceIds(request)
    const activeDeviceId = cookieDeviceId || clientDeviceId || null
    const reviews = await fetchPublicReviews(all)

    const response = NextResponse.json({
      reviews,
      device_id: activeDeviceId,
    })

    if (activeDeviceId && !cookieDeviceId) {
      setDeviceCookie(response, activeDeviceId)
    }

    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load reviews.'
    return NextResponse.json({ reviews: [], error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '').trim().slice(0, 500)

    if (!name || !review) {
      return NextResponse.json(
        { error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' },
        { status: 400 }
      )
    }

    const { cookieDeviceId, clientDeviceId, all } = collectCandidateDeviceIds(
      request,
      body?.device_id ?? body?.deviceId
    )
    const deviceId = cookieDeviceId || clientDeviceId || createDeviceId()
    const nextCandidates = Array.from(new Set([...all, deviceId]))

    const editToken = crypto.randomBytes(24).toString('hex')
    const editTokenHash = hashToken(editToken)

    const supabase = getSupabaseAdmin()
    const { data: inserted, error: insertError } = await supabase
      .from('reviews')
      .insert({
        name,
        review,
        is_hidden: false,
        device_id: deviceId,
        edit_token_hash: editTokenHash,
      })
      .select('id')
      .single()

    if (insertError) throw new Error(insertError.message)

    const reviews = await fetchPublicReviews(nextCandidates)

    const response = NextResponse.json(
      {
        reviews,
        device_id: deviceId,
        created: {
          id: inserted.id,
          token: editToken,
          device_id: deviceId,
        },
      },
      { status: 201 }
    )

    setDeviceCookie(response, deviceId)
    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to submit review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Review ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()

    // Branch 1: Admin Hide / Unhide moderation
    if (typeof body?.is_hidden === 'boolean') {
      const session = await getAlekaSession()
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
      }

      const { data: existing, error: findError } = await supabase
        .from('reviews')
        .select('id, name, review, is_hidden')
        .eq('id', id)
        .maybeSingle()

      if (findError) throw new Error(findError.message)
      if (!existing) {
        return NextResponse.json({ error: 'Review not found.' }, { status: 404 })
      }

      const nextHidden = body.is_hidden
      const { error: updateError } = await supabase
        .from('reviews')
        .update({ is_hidden: nextHidden })
        .eq('id', id)

      if (updateError) throw new Error(updateError.message)

      const snippet = String(existing.review ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120)

      await logTier2Activity(session, {
        section: 'reviews',
        action: nextHidden ? 'Hid Review' : 'Unhid Review',
        targetLabel: existing.name,
        details: snippet ? `“${snippet}”` : null,
      })

      const reviews = await fetchAdminReviews()
      return NextResponse.json({ reviews })
    }

    // Branch 2: Reviewer editing their own review
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '').trim().slice(0, 500)

    if (!name || !review) {
      return NextResponse.json(
        { error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' },
        { status: 400 }
      )
    }

    const { data: existing, error: findError } = await supabase
      .from('reviews')
      .select('id, device_id, edit_token_hash')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }

    const { cookieDeviceId, clientDeviceId, all } = collectCandidateDeviceIds(
      request,
      body?.device_id ?? body?.deviceId
    )

    if (!isReviewOwner(existing, all, body?.token)) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት የማስተካከል ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }

    const resolvedDeviceId =
      existing.device_id || cookieDeviceId || clientDeviceId || createDeviceId()
    const nextCandidates = Array.from(new Set([...all, resolvedDeviceId]))

    const updates: Record<string, string> = { name, review }
    if (!existing.device_id) {
      updates.device_id = resolvedDeviceId
    }

    const { error: updateError } = await supabase
      .from('reviews')
      .update(updates)
      .eq('id', id)

    if (updateError) throw new Error(updateError.message)

    const reviews = await fetchPublicReviews(nextCandidates)
    const response = NextResponse.json({
      reviews,
      device_id: resolvedDeviceId,
    })

    setDeviceCookie(response, resolvedDeviceId)
    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const url = new URL(request.url)
    const id = String(body?.id ?? url.searchParams.get('id') ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Review ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('reviews')
      .select('id, device_id, edit_token_hash')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }

    const { cookieDeviceId, clientDeviceId, all } = collectCandidateDeviceIds(
      request,
      body?.device_id ?? body?.deviceId
    )

    if (!isReviewOwner(existing, all, body?.token)) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት የመሰረዝ ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }

    const { error: deleteError } = await supabase
      .from('reviews')
      .delete()
      .eq('id', id)

    if (deleteError) throw new Error(deleteError.message)

    const resolvedDeviceId = existing.device_id || cookieDeviceId || clientDeviceId
    const nextCandidates = resolvedDeviceId
      ? Array.from(new Set([...all, resolvedDeviceId]))
      : all

    const reviews = await fetchPublicReviews(nextCandidates)
    const response = NextResponse.json({
      reviews,
      device_id: resolvedDeviceId ?? null,
    })

    if (resolvedDeviceId) {
      setDeviceCookie(response, resolvedDeviceId)
    }

    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}