import { NextRequest, NextResponse } from 'next/server'
import { put, del } from '@vercel/blob'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { getAlekaSession } from '@/lib/aleka-auth'
import { logTier2Activity } from '@/lib/tier2-log'

export const dynamic = 'force-dynamic'

const DEFAULT_BEU_URL = 'https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

function parseBooleanField(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
  }
  return fallback
}

async function fetchAllMenuItems(includeUnavailable: boolean) {
  let query = supabaseAdmin
    .from('menu_items')
    .select(
      'id, category, name, price, beu_url, beu_available, is_available, thumbnail_url, sort_order, created_at'
    )
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (!includeUnavailable) {
    query = query.eq('is_available', true)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((item) => ({
    ...item,
    beu_available: item.beu_available !== false,
    is_available: item.is_available !== false,
  }))
}

async function uploadThumbnail(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Unsupported image type. Use JPG, PNG, WebP, GIF, or AVIF.')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Thumbnail image must be 5 MB or smaller.')
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const blob = await put(`menu/${Date.now()}-${safeName}`, file, {
    access: 'public',
    addRandomSuffix: true,
  })
  return blob.url
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const wantAll = url.searchParams.get('includeUnavailable') === '1'
    const session = wantAll ? await getAlekaSession() : null
    const includeUnavailable = Boolean(wantAll && session)

    const items = await fetchAllMenuItems(includeUnavailable)
    const meat = items.filter((item) => item.category === 'meat')
    const fasting = items.filter((item) => item.category === 'fasting')

    return NextResponse.json(
      { items, meat, fasting },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    console.error('GET /api/menu error:', err)
    return NextResponse.json({ error: 'Failed to load menu.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const formData = await request.formData()
    const category = String(formData.get('category') || '').trim()
    const name = String(formData.get('name') || '').trim()
    const price = String(formData.get('price') || '').trim()
    const beuAvailable = parseBooleanField(formData.get('beu_available'), true)
    const isAvailable = parseBooleanField(formData.get('is_available'), true)
    const beuUrl = String(formData.get('beu_url') || '').trim() || DEFAULT_BEU_URL
    const file = formData.get('thumbnail')

    if (category !== 'meat' && category !== 'fasting') {
      return NextResponse.json({ error: 'Invalid category.' }, { status: 400 })
    }
    if (!name || !price) {
      return NextResponse.json({ error: 'Dish name and price are required.' }, { status: 400 })
    }

    let thumbnailUrl: string | null = null
    if (file instanceof File && file.size > 0) {
      thumbnailUrl = await uploadThumbnail(file)
    }

    const { data: lastRow } = await supabaseAdmin
      .from('menu_items')
      .select('sort_order')
      .eq('category', category)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle()

    const nextSortOrder = (typeof lastRow?.sort_order === 'number' ? lastRow.sort_order : 0) + 1

    const { error: insertError } = await supabaseAdmin.from('menu_items').insert({
      category,
      name,
      price,
      beu_url: beuUrl,
      beu_available: beuAvailable,
      is_available: isAvailable,
      thumbnail_url: thumbnailUrl,
      sort_order: nextSortOrder,
    })

    if (insertError) throw insertError

    if (session.role === 'tier2') {
      await logTier2Activity({
        adminUsername: session.username,
        section: 'menu',
        action: 'Added dish',
        targetLabel: name,
        details: `${category === 'meat' ? 'የፍስክ' : 'የጾም'} · ${price} · Available: ${isAvailable ? 'Yes' : 'No'} · BEU: ${beuAvailable ? 'ON' : 'OFF'}`,
      })
    }

    const items = await fetchAllMenuItems(true)
    return NextResponse.json({ items })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const contentType = request.headers.get('content-type') || ''

    // Fast path: JSON payload for quick Availability checkbox toggle
    if (contentType.includes('application/json')) {
      const body = await request.json().catch(() => null)
      const id = String(body?.id || '').trim()
      if (!id) {
        return NextResponse.json({ error: 'Dish ID is required.' }, { status: 400 })
      }

      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('menu_items')
        .select('id, name, is_available')
        .eq('id', id)
        .maybeSingle()

      if (fetchErr || !existing) {
        return NextResponse.json({ error: 'Dish not found.' }, { status: 404 })
      }

      const nextAvailable = parseBooleanField(body?.is_available, existing.is_available !== false)

      const { error: updateErr } = await supabaseAdmin
        .from('menu_items')
        .update({ is_available: nextAvailable })
        .eq('id', id)

      if (updateErr) throw updateErr

      if (session.role === 'tier2') {
        await logTier2Activity({
          adminUsername: session.username,
          section: 'menu',
          action: nextAvailable ? 'Marked dish available' : 'Marked dish unavailable',
          targetLabel: existing.name,
          details: nextAvailable
            ? 'Restored to public menu in original position'
            : 'Hidden from public menu',
        })
      }

      const items = await fetchAllMenuItems(true)
      return NextResponse.json({ items })
    }

    // Full FormData edit path (preserves sort_order)
    const formData = await request.formData()
    const id = String(formData.get('id') || '').trim()
    const category = String(formData.get('category') || '').trim()
    const name = String(formData.get('name') || '').trim()
    const price = String(formData.get('price') || '').trim()
    const beuAvailable = parseBooleanField(formData.get('beu_available'), true)
    const isAvailable = parseBooleanField(formData.get('is_available'), true)
    const beuUrl = String(formData.get('beu_url') || '').trim() || DEFAULT_BEU_URL
    const removeThumbnail = parseBooleanField(formData.get('remove_thumbnail'), false)
    const file = formData.get('thumbnail')

    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required.' }, { status: 400 })
    }
    if (category !== 'meat' && category !== 'fasting') {
      return NextResponse.json({ error: 'Invalid category.' }, { status: 400 })
    }
    if (!name || !price) {
      return NextResponse.json({ error: 'Dish name and price are required.' }, { status: 400 })
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('menu_items')
      .select('id, name, thumbnail_url')
      .eq('id', id)
      .maybeSingle()

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Dish not found.' }, { status: 404 })
    }

    let nextThumbnailUrl: string | null = existing.thumbnail_url ?? null
    if (file instanceof File && file.size > 0) {
      nextThumbnailUrl = await uploadThumbnail(file)
      if (existing.thumbnail_url && existing.thumbnail_url.includes('blob.vercel-storage.com')) {
        del(existing.thumbnail_url).catch(() => {})
      }
    } else if (removeThumbnail) {
      if (existing.thumbnail_url && existing.thumbnail_url.includes('blob.vercel-storage.com')) {
        del(existing.thumbnail_url).catch(() => {})
      }
      nextThumbnailUrl = null
    }

    const { error: updateErr } = await supabaseAdmin
      .from('menu_items')
      .update({
        category,
        name,
        price,
        beu_url: beuUrl,
        beu_available: beuAvailable,
        is_available: isAvailable,
        thumbnail_url: nextThumbnailUrl,
      })
      .eq('id', id)

    if (updateErr) throw updateErr

    if (session.role === 'tier2') {
      await logTier2Activity({
        adminUsername: session.username,
        section: 'menu',
        action: 'Updated dish',
        targetLabel: name,
        details: `${category === 'meat' ? 'የፍስክ' : 'የጾም'} · ${price} · Available: ${isAvailable ? 'Yes' : 'No'} · BEU: ${beuAvailable ? 'ON' : 'OFF'}`,
      })
    }

    const items = await fetchAllMenuItems(true)
    return NextResponse.json({ items })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const id = String(body?.id || '').trim()
    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required.' }, { status: 400 })
    }

    const { data: existing } = await supabaseAdmin
      .from('menu_items')
      .select('id, name, thumbnail_url')
      .eq('id', id)
      .maybeSingle()

    const { error: deleteErr } = await supabaseAdmin.from('menu_items').delete().eq('id', id)
    if (deleteErr) throw deleteErr

    if (existing?.thumbnail_url && existing.thumbnail_url.includes('blob.vercel-storage.com')) {
      del(existing.thumbnail_url).catch(() => {})
    }

    if (session.role === 'tier2' && existing) {
      await logTier2Activity({
        adminUsername: session.username,
        section: 'menu',
        action: 'Removed dish',
        targetLabel: existing.name,
      })
    }

    const items = await fetchAllMenuItems(true)
    return NextResponse.json({ items })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}