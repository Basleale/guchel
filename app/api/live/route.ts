import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export const dynamic = 'force-dynamic'

const DEVICE_COOKIE_NAME = 'guchel_device_id'

// Stable per deployment — only changes when the site is redeployed
const DEPLOY_BUILD_VERSION =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
  'local-dev-v1'

function sanitizeDeviceId(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  return /^[a-zA-Z0-9_-]{8,128}$/.test(trimmed) ? trimmed : null
}

function resolveDeviceId(request: NextRequest): string {
  const fromHeader = sanitizeDeviceId(request.headers.get('x-guchel-device-id'))
  if (fromHeader) return fromHeader

  const fromCookie = sanitizeDeviceId(request.cookies.get(DEVICE_COOKIE_NAME)?.value)
  if (fromCookie) return fromCookie

  return `dev_${crypto.randomBytes(16).toString('hex')}`
}

export async function GET(request: NextRequest) {
  try {
    const deviceId = resolveDeviceId(request)
    const clientSig = new URL(request.url).searchParams.get('sig') || ''

    const [menuRes, postsRes, reviewsRes, settingsRes] = await Promise.all([
      supabaseAdmin
        .from('menu_items')
        .select(
          'id, category, name, price, beu_url, beu_available, is_available, thumbnail_url, sort_order, created_at'
        )
        .eq('is_available', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabaseAdmin
        .from('newsfeed_posts')
        .select('id, title, body, image_url, author, created_at, updated_at')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('reviews')
        .select('id, name, review, device_id, is_hidden, created_at')
        .eq('is_hidden', false)
        .order('created_at', { ascending: true }),
      supabaseAdmin
        .from('site_settings')
        .select('show_public_download, show_admin_download, updated_at')
        .eq('id', 1)
        .maybeSingle(),
    ])

    if (menuRes.error) throw menuRes.error
    if (postsRes.error) throw postsRes.error
    if (reviewsRes.error) throw reviewsRes.error

    const items = (menuRes.data ?? []).map((item) => ({
      id: item.id,
      category: item.category as 'meat' | 'fasting',
      name: item.name,
      price: item.price,
      beu_url: item.beu_url,
      beu_available: item.beu_available !== false,
      thumbnail_url: item.thumbnail_url ?? null,
    }))

    const meat = items.filter((item) => item.category === 'meat')
    const fasting = items.filter((item) => item.category === 'fasting')
    const posts = postsRes.data ?? []

    const rawReviews = reviewsRes.data ?? []
    const reviews = rawReviews
      .map((r, idx) => ({
        id: r.id,
        index: idx + 1,
        name: r.name,
        review: r.review,
        created_at: r.created_at,
        can_edit: Boolean(r.device_id && r.device_id === deviceId),
      }))
      .reverse()

    const settings = {
      show_public_download: settingsRes.data?.show_public_download !== false,
      show_admin_download: settingsRes.data?.show_admin_download !== false,
      updated_at: settingsRes.data?.updated_at ?? null,
    }

    const assets = {
      buildVersion: DEPLOY_BUILD_VERSION,
      files: {} as Record<string, string>,
    }

    const payloadForHash = {
      items,
      posts,
      reviews,
      settings,
      buildVersion: DEPLOY_BUILD_VERSION,
    }

    const signature = crypto
      .createHash('sha256')
      .update(JSON.stringify(payloadForHash))
      .digest('hex')
      .slice(0, 20)

    const responseBody =
      clientSig && clientSig === signature
        ? { unchanged: true, signature, device_id: deviceId }
        : {
            unchanged: false,
            signature,
            device_id: deviceId,
            menu: { items, meat, fasting },
            posts,
            reviews,
            settings,
            assets,
          }

    const res = NextResponse.json(responseBody, {
      headers: { 'Cache-Control': 'no-store' },
    })

    res.cookies.set(DEVICE_COOKIE_NAME, deviceId, {
      httpOnly: false,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 5,
    })

    return res
  } catch (err) {
    console.error('GET /api/live error:', err)
    return NextResponse.json({ error: 'Live sync failed.' }, { status: 500 })
  }
}