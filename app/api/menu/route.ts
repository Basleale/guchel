import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { logTier2Activity } from '@/lib/tier2-log'

export const dynamic = 'force-dynamic'

const DEFAULT_BEU_URL = 'https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

export type DbMenuItem = {
  id: string
  category: 'meat' | 'fasting'
  name: string
  price: string
  beu_url: string
  beu_available: boolean
  thumbnail_url: string | null
  sort_order: number
  created_at: string
}

function parseBooleanField(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === 'boolean') return raw
  if (raw === undefined || raw === null || raw === '') return fallback
  const normalized = String(raw).trim().toLowerCase()
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true
  if (['false', '0', 'no', 'off'].includes(normalized)) return false
  return fallback
}

function normalizeBeuUrl(raw: unknown): { url: string; error: string | null } {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) {
    return { url: DEFAULT_BEU_URL, error: null }
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { url: '', error: 'BEU link must start with http:// or https://' }
    }
    return { url: parsed.toString(), error: null }
  } catch {
    return { url: '', error: 'Please enter a valid BEU Delivery URL.' }
  }
}

function normalizeOptionalThumbnailUrl(raw: unknown): string | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/')) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

function getSafeExtension(file: File): string {
  const byType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
  }
  if (byType[file.type]) return byType[file.type]
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '')
  return ext || 'jpg'
}

async function uploadDishThumbnail(file: File): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('Missing BLOB_READ_WRITE_TOKEN environment variable.')
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Unsupported thumbnail format. Use JPG, PNG, WebP, GIF, or AVIF.')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Thumbnail image is too large. Maximum size is 5 MB.')
  }

  const ext = getSafeExtension(file)
  const pathname = `menu-thumbnails/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const blob = await put(pathname, file, {
    access: 'public',
    addRandomSuffix: true,
    contentType: file.type,
  })

  return blob.url
}

async function deleteBlobIfManaged(url: string | null | undefined): Promise<void> {
  if (!url || !process.env.BLOB_READ_WRITE_TOKEN) return
  if (!url.includes('.blob.vercel-storage.com')) return
  try {
    await del(url)
  } catch {
    // Ignore already-deleted or unreachable blob errors
  }
}

async function requireAdmin() {
  const session = await getAlekaSession()
  if (!session) {
    return {
      error: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }),
      session: null,
    }
  }
  return { error: null, session }
}

async function fetchMenuPayload() {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('menu_items')
    .select(
      'id, category, name, price, beu_url, beu_available, thumbnail_url, sort_order, created_at'
    )
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(error.message)
  }

  const items = ((data ?? []) as DbMenuItem[]).map((item) => ({
    ...item,
    beu_available: item.beu_available !== false,
  }))

  return {
    items,
    meat: items.filter((item) => item.category === 'meat'),
    fasting: items.filter((item) => item.category === 'fasting'),
  }
}

export async function GET() {
  try {
    const payload = await fetchMenuPayload()
    return NextResponse.json(payload)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load menu.'
    return NextResponse.json(
      { items: [], meat: [], fasting: [], error: message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  let uploadedUrl: string | null = null

  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const contentType = request.headers.get('content-type') || ''
    let rawCategory: unknown
    let rawName: unknown
    let rawPrice: unknown
    let rawBeuUrl: unknown
    let rawBeuAvailable: unknown
    let rawSortOrder: number | undefined
    let thumbnailUrl: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rawCategory = formData.get('category')
      rawName = formData.get('name')
      rawPrice = formData.get('price')
      rawBeuUrl = formData.get('beu_url') ?? formData.get('beuUrl')
      rawBeuAvailable = formData.get('beu_available') ?? formData.get('beuAvailable')

      const sortEntry = formData.get('sort_order')
      if (sortEntry !== null && String(sortEntry).trim() !== '') {
        const parsedSort = Number(sortEntry)
        if (Number.isFinite(parsedSort)) rawSortOrder = Math.floor(parsedSort)
      }

      const fileEntry = formData.get('thumbnail')
      if (fileEntry instanceof File && fileEntry.size > 0) {
        uploadedUrl = await uploadDishThumbnail(fileEntry)
        thumbnailUrl = uploadedUrl
      } else {
        thumbnailUrl = normalizeOptionalThumbnailUrl(formData.get('thumbnail_url'))
      }
    } else {
      const body = await request.json().catch(() => null)
      rawCategory = body?.category
      rawName = body?.name
      rawPrice = body?.price
      rawBeuUrl = body?.beu_url ?? body?.beuUrl
      rawBeuAvailable = body?.beu_available ?? body?.beuAvailable
      if (typeof body?.sort_order === 'number' && Number.isFinite(body.sort_order)) {
        rawSortOrder = Math.floor(body.sort_order)
      }
      thumbnailUrl = normalizeOptionalThumbnailUrl(body?.thumbnail_url)
    }

    const category =
      rawCategory === 'fasting' ? 'fasting' : rawCategory === 'meat' ? 'meat' : null
    const name = String(rawName ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 120)
    const price = String(rawPrice ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 40)
    const beuAvailable = parseBooleanField(rawBeuAvailable, true)
    const { url: beuUrl, error: urlError } = normalizeBeuUrl(rawBeuUrl)

    if (!category) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json(
        { error: 'Category must be either "meat" or "fasting".' },
        { status: 400 }
      )
    }
    if (!name || !price) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json(
        { error: 'Dish name and price are required.' },
        { status: 400 }
      )
    }
    if (urlError) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json({ error: urlError }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: lastRow } = await supabase
      .from('menu_items')
      .select('sort_order')
      .eq('category', category)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle()

    const nextOrder =
      rawSortOrder !== undefined ? rawSortOrder : (lastRow?.sort_order ?? 0) + 1

    const { error: insertError } = await supabase.from('menu_items').insert({
      category,
      name,
      price,
      beu_url: beuUrl,
      beu_available: beuAvailable,
      thumbnail_url: thumbnailUrl,
      sort_order: nextOrder,
    })

    if (insertError) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      throw new Error(insertError.message)
    }

    await logTier2Activity(session, {
      section: 'menu',
      action: 'Added Dish',
      targetLabel: name,
      details: `${category === 'meat' ? 'የፍስክ (Meat)' : 'የጾም (Fasting)'} · ${price} · BEU: ${beuAvailable ? 'On' : 'Off'}${thumbnailUrl ? ' · With photo' : ''}`,
    })

    const payload = await fetchMenuPayload()
    return NextResponse.json(payload, { status: 201 })
  } catch (err) {
    if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
    const message = err instanceof Error ? err.message : 'Failed to add dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  let uploadedUrl: string | null = null

  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const contentType = request.headers.get('content-type') || ''
    let id = ''
    let category: unknown
    let name: unknown
    let price: unknown
    let beuUrlRaw: unknown
    let beuAvailableRaw: unknown
    let hasBeuAvailable = false
    let sortOrderRaw: unknown
    let newThumbnailFile: File | null = null
    let removeThumbnail = false
    let explicitThumbnailUrl: string | null | undefined

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      id = String(formData.get('id') ?? '').trim()
      if (formData.has('category')) category = formData.get('category')
      if (formData.has('name')) name = formData.get('name')
      if (formData.has('price')) price = formData.get('price')
      if (formData.has('beu_url') || formData.has('beuUrl')) {
        beuUrlRaw = formData.get('beu_url') ?? formData.get('beuUrl')
      }
      if (formData.has('beu_available') || formData.has('beuAvailable')) {
        hasBeuAvailable = true
        beuAvailableRaw = formData.get('beu_available') ?? formData.get('beuAvailable')
      }
      if (formData.has('sort_order')) {
        const parsedSort = Number(formData.get('sort_order'))
        if (Number.isFinite(parsedSort)) sortOrderRaw = Math.floor(parsedSort)
      }
      removeThumbnail = String(formData.get('remove_thumbnail') ?? '') === 'true'
      const fileEntry = formData.get('thumbnail')
      if (fileEntry instanceof File && fileEntry.size > 0) {
        newThumbnailFile = fileEntry
      } else if (formData.has('thumbnail_url')) {
        explicitThumbnailUrl = normalizeOptionalThumbnailUrl(formData.get('thumbnail_url'))
      }
    } else {
      const body = await request.json().catch(() => null)
      id = String(body?.id ?? '').trim()
      category = body?.category
      name = body?.name
      price = body?.price
      if (body?.beu_url !== undefined || body?.beuUrl !== undefined) {
        beuUrlRaw = body?.beu_url ?? body?.beuUrl
      }
      if (body?.beu_available !== undefined || body?.beuAvailable !== undefined) {
        hasBeuAvailable = true
        beuAvailableRaw = body?.beu_available ?? body?.beuAvailable
      }
      sortOrderRaw = body?.sort_order
      removeThumbnail = Boolean(body?.remove_thumbnail)
      if (body?.thumbnail_url !== undefined) {
        explicitThumbnailUrl = normalizeOptionalThumbnailUrl(body.thumbnail_url)
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('menu_items')
      .select('id, category, name, price, beu_url, beu_available, thumbnail_url')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'Dish not found.' }, { status: 404 })
    }

    const updates: Record<string, string | number | boolean | null> = {}

    if (category !== undefined) {
      if (category !== 'meat' && category !== 'fasting') {
        return NextResponse.json(
          { error: 'Category must be either "meat" or "fasting".' },
          { status: 400 }
        )
      }
      updates.category = category
    }

    if (name !== undefined) {
      const cleanName = String(name).replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
      if (!cleanName) {
        return NextResponse.json({ error: 'Dish name cannot be empty.' }, { status: 400 })
      }
      updates.name = cleanName
    }

    if (price !== undefined) {
      const cleanPrice = String(price).replace(/[\r\n]+/g, ' ').trim().slice(0, 40)
      if (!cleanPrice) {
        return NextResponse.json({ error: 'Price cannot be empty.' }, { status: 400 })
      }
      updates.price = cleanPrice
    }

    if (beuUrlRaw !== undefined) {
      const { url, error: urlError } = normalizeBeuUrl(beuUrlRaw)
      if (urlError) {
        return NextResponse.json({ error: urlError }, { status: 400 })
      }
      updates.beu_url = url
    }

    if (hasBeuAvailable) {
      updates.beu_available = parseBooleanField(beuAvailableRaw, true)
    }

    if (typeof sortOrderRaw === 'number' && Number.isFinite(sortOrderRaw)) {
      updates.sort_order = Math.floor(sortOrderRaw)
    }

    let nextThumbnailUrl: string | null | undefined = undefined
    if (newThumbnailFile) {
      uploadedUrl = await uploadDishThumbnail(newThumbnailFile)
      nextThumbnailUrl = uploadedUrl
      updates.thumbnail_url = uploadedUrl
    } else if (removeThumbnail) {
      nextThumbnailUrl = null
      updates.thumbnail_url = null
    } else if (explicitThumbnailUrl !== undefined) {
      nextThumbnailUrl = explicitThumbnailUrl
      updates.thumbnail_url = explicitThumbnailUrl
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No fields to update.' }, { status: 400 })
    }

    const { error: updateError } = await supabase
      .from('menu_items')
      .update(updates)
      .eq('id', id)

    if (updateError) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      throw new Error(updateError.message)
    }

    if (
      nextThumbnailUrl !== undefined &&
      existing.thumbnail_url &&
      existing.thumbnail_url !== nextThumbnailUrl
    ) {
      await deleteBlobIfManaged(existing.thumbnail_url)
    }

    const changes: string[] = []
    if (typeof updates.name === 'string' && updates.name !== existing.name) {
      changes.push(`Name: "${existing.name}" → "${updates.name}"`)
    }
    if (typeof updates.price === 'string' && updates.price !== existing.price) {
      changes.push(`Price: ${existing.price} → ${updates.price}`)
    }
    if (typeof updates.category === 'string' && updates.category !== existing.category) {
      changes.push(
        `Category: ${existing.category === 'meat' ? 'የፍስክ' : 'የጾም'} → ${updates.category === 'meat' ? 'የፍስክ' : 'የጾም'}`
      )
    }
    if (
      typeof updates.beu_available === 'boolean' &&
      updates.beu_available !== (existing.beu_available !== false)
    ) {
      changes.push(`BEU: ${updates.beu_available ? 'Enabled' : 'Disabled'}`)
    }
    if (typeof updates.beu_url === 'string' && updates.beu_url !== existing.beu_url) {
      changes.push('Updated BEU link')
    }
    if (nextThumbnailUrl !== undefined && nextThumbnailUrl !== existing.thumbnail_url) {
      changes.push(nextThumbnailUrl ? 'Updated thumbnail photo' : 'Removed thumbnail photo')
    }

    await logTier2Activity(session, {
      section: 'menu',
      action: 'Updated Dish',
      targetLabel: String(updates.name ?? existing.name),
      details: changes.length > 0 ? changes.join(' · ') : 'Saved dish settings',
    })

    const payload = await fetchMenuPayload()
    return NextResponse.json(payload)
  } catch (err) {
    if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
    const message = err instanceof Error ? err.message : 'Failed to update dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const body = await request.json().catch(() => null)
    const url = new URL(request.url)
    const id = String(body?.id ?? url.searchParams.get('id') ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Dish ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('menu_items')
      .select('id, name, category, price, thumbnail_url')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'Dish not found.' }, { status: 404 })
    }

    const { error: deleteError } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', id)

    if (deleteError) {
      throw new Error(deleteError.message)
    }

    if (existing.thumbnail_url) {
      await deleteBlobIfManaged(existing.thumbnail_url)
    }

    await logTier2Activity(session, {
      section: 'menu',
      action: 'Removed Dish',
      targetLabel: existing.name,
      details: `${existing.category === 'meat' ? 'የፍስክ (Meat)' : 'የጾም (Fasting)'} · ${existing.price}`,
    })

    const payload = await fetchMenuPayload()
    return NextResponse.json(payload)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete dish.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}