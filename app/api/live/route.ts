import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getPublicAssetVersions } from '@/lib/public-assets'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const DEVICE_COOKIE_NAME = 'guchel_device_id'
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5 // 5 years

type DbMenuItem = {
  id: string
  category: 'meat' | 'fasting'
  name: string
  price: string
  beu_url: string
  beu_available: boolean | null
  thumbnail_url: string | null
  sort_order: number
  created_at: string
}

type DbNewsfeedPost = {
  id: string
  title: string
  body: string
  image_url: string | null
  author: string
  created_at: string
  updated_at: string
}

type DbReviewRow = {
  id: string
  name: string
  review: string
  is_hidden: boolean | null
  created_at: string
  device_id: string | null
}

function sanitizeDeviceId(raw: unknown): string | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(trimmed)) return null
  return trimmed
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

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const clientSig = url.searchParams.get('sig')?.trim() || ''

    const cookieDeviceId = sanitizeDeviceId(request.cookies.get(DEVICE_COOKIE_NAME)?.value)
    const clientDeviceId = sanitizeDeviceId(
      request.headers.get('x-guchel-device-id') ?? url.searchParams.get('deviceId')
    )
    const candidateDeviceIds = Array.from(
      new Set([cookieDeviceId, clientDeviceId].filter((v): v is string => Boolean(v)))
    )
    const activeDeviceId = cookieDeviceId || clientDeviceId || null

    const supabase = getSupabaseAdmin()

    const [menuRes, postsRes, reviewsRes, settingsRes] = await Promise.all([
      supabase
        .from('menu_items')
        .select(
          'id, category, name, price, beu_url, beu_available, thumbnail_url, sort_order, created_at'
        )
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('newsfeed_posts')
        .select('id, title, body, image_url, author, created_at, updated_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('reviews')
        .select('id, name, review, is_hidden, created_at, device_id')
        .order('created_at', { ascending: true }),
      supabase
        .from('site_settings')
        .select('show_public_download, show_admin_download, updated_at')
        .eq('id', 'global')
        .maybeSingle(),
    ])

    if (menuRes.error) throw new Error(menuRes.error.message)
    if (postsRes.error) throw new Error(postsRes.error.message)
    if (reviewsRes.error) throw new Error(reviewsRes.error.message)

    const items = ((menuRes.data ?? []) as DbMenuItem[]).map((item) => ({
      ...item,
      beu_available: item.beu_available !== false,
    }))

    const meat = items.filter((item) => item.category === 'meat')
    const fasting = items.filter((item) => item.category === 'fasting')
    const posts = (postsRes.data ?? []) as DbNewsfeedPost[]

    const visibleReviews = ((reviewsRes.data ?? []) as DbReviewRow[])
      .filter((row) => !row.is_hidden)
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

    const settingsRow = settingsRes.error ? null : settingsRes.data
    const settings = {
      show_public_download: settingsRow ? settingsRow.show_public_download !== false : true,
      show_admin_download: settingsRow ? settingsRow.show_admin_download !== false : true,
      updated_at: settingsRow?.updated_at ?? null,
    }

    const assets = getPublicAssetVersions()

    const livePayload = {
      menu: { items, meat, fasting },
      posts,
      reviews: visibleReviews,
      settings,
      assets,
    }

    const signature = crypto
      .createHash('sha256')
      .update(JSON.stringify(livePayload))
      .digest('hex')
      .slice(0, 20)

    const syncedAt = new Date().toISOString()
    const headers = {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    }

    if (clientSig && clientSig === signature) {
      const response = NextResponse.json(
        {
          unchanged: true,
          signature,
          synced_at: syncedAt,
          device_id: activeDeviceId,
        },
        { headers }
      )
      if (activeDeviceId && !cookieDeviceId) {
        setDeviceCookie(response, activeDeviceId)
      }
      return response
    }

    const response = NextResponse.json(
      {
        unchanged: false,
        signature,
        synced_at: syncedAt,
        device_id: activeDeviceId,
        ...livePayload,
      },
      { headers }
    )

    if (activeDeviceId && !cookieDeviceId) {
      setDeviceCookie(response, activeDeviceId)
    }

    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync live data.'
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}