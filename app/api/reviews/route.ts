import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type DbReviewRow = {
  id: string
  name: string
  review: string
  token?: string
  is_hidden: boolean
  created_at: string
}

export type PublicReviewItem = {
  id: string
  index: number
  name: string
  review: string
  created_at: string
}

export type AdminReviewItem = PublicReviewItem & {
  is_hidden: boolean
}

function safeTokenEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest()
  const hashB = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(hashA, hashB)
}

async function fetchPublicReviews(): Promise<PublicReviewItem[]> {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, review, created_at')
    .eq('is_hidden', false)
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  const rows = (data ?? []) as Omit<DbReviewRow, 'is_hidden' | 'token'>[]
  return rows
    .map((item, i) => ({
      id: item.id,
      index: i + 1,
      name: item.name,
      review: item.review,
      created_at: item.created_at,
    }))
    .reverse()
}

async function fetchAdminReviews(): Promise<AdminReviewItem[]> {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, review, is_hidden, created_at')
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  const rows = (data ?? []) as Omit<DbReviewRow, 'token'>[]
  return rows
    .map((item, i) => ({
      id: item.id,
      index: i + 1,
      name: item.name,
      review: item.review,
      is_hidden: item.is_hidden,
      created_at: item.created_at,
    }))
    .reverse()
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const includeHidden =
      url.searchParams.get('includeHidden') === '1' ||
      url.searchParams.get('includeHidden') === 'true'

    if (includeHidden) {
      const session = await getAlekaSession()
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
      }
      const reviews = await fetchAdminReviews()
      return NextResponse.json({ reviews })
    }

    const reviews = await fetchPublicReviews()
    return NextResponse.json({ reviews })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load reviews.'
    return NextResponse.json({ reviews: [], error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500)

    if (!name || !review) {
      return NextResponse.json(
        { error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' },
        { status: 400 }
      )
    }

    const token = crypto.randomUUID()
    const supabase = getSupabaseAdmin()

    const { data: inserted, error: insertError } = await supabase
      .from('reviews')
      .insert({
        name,
        review,
        token,
        is_hidden: false,
      })
      .select('id')
      .single()

    if (insertError || !inserted) {
      throw new Error(insertError?.message || 'Could not save review.')
    }

    const reviews = await fetchPublicReviews()
    return NextResponse.json(
      {
        reviews,
        created: { id: inserted.id, token },
      },
      { status: 201 }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }

    // Branch 1: Admin moderation (Hide / Unhide review)
    if (typeof body?.is_hidden === 'boolean') {
      const session = await getAlekaSession()
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
      }

      const supabase = getSupabaseAdmin()
      const { data: updatedRow, error: updateError } = await supabase
        .from('reviews')
        .update({ is_hidden: body.is_hidden })
        .eq('id', id)
        .select('id')
        .maybeSingle()

      if (updateError) {
        throw new Error(updateError.message)
      }
      if (!updatedRow) {
        return NextResponse.json({ error: 'Review not found.' }, { status: 404 })
      }

      const reviews = await fetchAdminReviews()
      return NextResponse.json({ reviews })
    }

    // Branch 2: Visitor editing their own review via local token
    const token = String(body?.token ?? '').trim()
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500)

    if (!token) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት ለማስተካከል ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }
    if (!name || !review) {
      return NextResponse.json(
        { error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' },
        { status: 400 }
      )
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('reviews')
      .select('id, token')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }
    if (!existing.token || !safeTokenEqual(existing.token, token)) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት ለማስተካከል ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }

    const { error: updateError } = await supabase
      .from('reviews')
      .update({ name, review })
      .eq('id', id)

    if (updateError) throw new Error(updateError.message)

    const reviews = await fetchPublicReviews()
    return NextResponse.json({ reviews })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not update review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()
    const token = String(body?.token ?? '').trim()

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }
    if (!token) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት ለመሰረዝ ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('reviews')
      .select('id, token')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }
    if (!existing.token || !safeTokenEqual(existing.token, token)) {
      return NextResponse.json(
        { error: 'ይህን አስተያየት ለመሰረዝ ፈቃድ የለዎትም።' },
        { status: 403 }
      )
    }

    const { error: deleteError } = await supabase
      .from('reviews')
      .delete()
      .eq('id', id)

    if (deleteError) throw new Error(deleteError.message)

    const reviews = await fetchPublicReviews()
    return NextResponse.json({ reviews })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not delete review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}