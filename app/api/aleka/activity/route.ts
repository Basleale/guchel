import { NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { Tier2ActivityLogEntry, Tier2LogSection } from '@/lib/tier2-log'

export const dynamic = 'force-dynamic'

const VALID_SECTIONS = new Set<Tier2LogSection>(['menu', 'newsfeed', 'reviews'])

export async function GET(request: Request) {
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

    const url = new URL(request.url)
    const sectionParam = url.searchParams.get('section')?.trim() || ''
    const adminParam = url.searchParams.get('admin')?.trim() || ''
    const rawLimit = Number(url.searchParams.get('limit') ?? 120)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(250, Math.max(1, Math.floor(rawLimit)))
      : 120

    const supabase = getSupabaseAdmin()

    let query = supabase
      .from('tier2_activity_logs')
      .select('id, admin_username, section, action, target_label, details, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (VALID_SECTIONS.has(sectionParam as Tier2LogSection)) {
      query = query.eq('section', sectionParam)
    }

    if (adminParam && adminParam !== 'all') {
      query = query.eq('admin_username', adminParam)
    }

    const { data, error } = await query
    if (error) {
      throw new Error(error.message)
    }

    const logs = (data ?? []) as Tier2ActivityLogEntry[]

    // Collect unique Tier 2 usernames present in logs for the filter dropdown
    const { data: adminRows } = await supabase
      .from('tier2_activity_logs')
      .select('admin_username')
      .order('created_at', { ascending: false })
      .limit(500)

    const adminUsernames = Array.from(
      new Set(
        (adminRows ?? [])
          .map((row) => String(row.admin_username ?? '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b))

    return NextResponse.json({
      logs,
      admins: adminUsernames,
    })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load Tier 2 activity logs.'
    return NextResponse.json({ logs: [], admins: [], error: message }, { status: 500 })
  }
}