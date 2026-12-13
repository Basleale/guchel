import { NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export type SiteSettings = {
  show_public_download: boolean
  show_admin_download: boolean
  updated_at: string | null
}

const DEFAULT_SETTINGS: SiteSettings = {
  show_public_download: true,
  show_admin_download: true,
  updated_at: null,
}

async function fetchSiteSettings(): Promise<SiteSettings> {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('site_settings')
    .select('show_public_download, show_admin_download, updated_at')
    .eq('id', 'global')
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }

  if (!data) {
    return { ...DEFAULT_SETTINGS }
  }

  return {
    show_public_download: data.show_public_download !== false,
    show_admin_download: data.show_admin_download !== false,
    updated_at: data.updated_at ?? null,
  }
}

export async function GET() {
  try {
    const settings = await fetchSiteSettings()
    return NextResponse.json(
      { settings },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load site settings.'
    return NextResponse.json(
      { settings: DEFAULT_SETTINGS, error: message },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }
    if (session.role !== 'tier1') {
      return NextResponse.json(
        { error: 'Forbidden. Tier 1 access required.' },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => null)
    const hasPublic = typeof body?.show_public_download === 'boolean'
    const hasAdmin = typeof body?.show_admin_download === 'boolean'

    if (!hasPublic && !hasAdmin) {
      return NextResponse.json(
        { error: 'Provide show_public_download and/or show_admin_download boolean values.' },
        { status: 400 }
      )
    }

    const current = await fetchSiteSettings()
    const nextPublic = hasPublic
      ? Boolean(body.show_public_download)
      : current.show_public_download
    const nextAdmin = hasAdmin
      ? Boolean(body.show_admin_download)
      : current.show_admin_download
    const now = new Date().toISOString()

    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase
      .from('site_settings')
      .upsert(
        {
          id: 'global',
          show_public_download: nextPublic,
          show_admin_download: nextAdmin,
          updated_at: now,
        },
        { onConflict: 'id' }
      )
      .select('show_public_download, show_admin_download, updated_at')
      .single()

    if (error) {
      throw new Error(error.message)
    }

    const settings: SiteSettings = {
      show_public_download: data.show_public_download !== false,
      show_admin_download: data.show_admin_download !== false,
      updated_at: data.updated_at ?? now,
    }

    return NextResponse.json(
      { settings },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update site settings.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}