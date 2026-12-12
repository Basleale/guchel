import { NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const VALID_EVENT_TYPES = new Set([
  'visit',
  'dish_click',
  'order_beu',
  'order_call',
] as const)

type EventType = 'visit' | 'dish_click' | 'order_beu' | 'order_call'

type AnalyticsRow = {
  id: number
  event_type: EventType
  dish_name: string | null
  category: string | null
  visitor_id: string | null
  created_at: string
}

type DishStats = {
  dish_name: string
  category: string | null
  clicks: number
  beu_orders: number
  call_orders: number
  total_orders: number
}

type DailyPoint = {
  date: string
  visits: number
  dish_clicks: number
  orders: number
}

const DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Addis_Ababa',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function toLocalDateKey(iso: string): string {
  return DATE_FORMATTER.format(new Date(iso))
}

function getRangeStartIso(range: string): string | null {
  const now = Date.now()
  switch (range) {
    case '24h':
      return new Date(now - 24 * 60 * 60 * 1000).toISOString()
    case '7d':
      return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
    default:
      return null
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.text()
    if (!raw) {
      return NextResponse.json({ error: 'Empty payload.' }, { status: 400 })
    }

    let body: Record<string, unknown>
    try {
      body = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
    }

    const eventType = String(body?.event_type ?? '').trim() as EventType
    if (!VALID_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: 'Invalid event type.' }, { status: 400 })
    }

    const rawDishName =
      typeof body?.dish_name === 'string'
        ? body.dish_name.replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
        : ''
    const dishName = rawDishName || null

    const rawCategory =
      typeof body?.category === 'string' ? body.category.trim().toLowerCase() : ''
    const category =
      rawCategory === 'meat' || rawCategory === 'fasting' || rawCategory === 'general'
        ? rawCategory
        : null

    const rawVisitorId =
      typeof body?.visitor_id === 'string'
        ? body.visitor_id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : ''
    const visitorId = rawVisitorId || null

    const supabase = getSupabaseAdmin()
    const { error } = await supabase.from('analytics_events').insert({
      event_type: eventType,
      dish_name: dishName,
      category,
      visitor_id: visitorId,
    })

    if (error) {
      throw new Error(error.message)
    }

    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to record analytics event.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

export async function GET(request: Request) {
  try {
    const session = await getAlekaSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }
    if (session.role !== 'tier1') {
      return NextResponse.json(
        { error: 'Only Tier 1 admins can view website analytics.' },
        { status: 403 }
      )
    }

    const url = new URL(request.url)
    const rangeParam = (url.searchParams.get('range') || '30d').toLowerCase()
    const range =
      rangeParam === '24h' ||
      rangeParam === '7d' ||
      rangeParam === '30d' ||
      rangeParam === 'all'
        ? rangeParam
        : '30d'
    const sinceIso = getRangeStartIso(range)

    const supabase = getSupabaseAdmin()
    const PAGE_SIZE = 1000
    const MAX_ROWS = 50000
    const rows: AnalyticsRow[] = []

    for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
      let query = supabase
        .from('analytics_events')
        .select('id, event_type, dish_name, category, visitor_id, created_at')
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1)

      if (sinceIso) {
        query = query.gte('created_at', sinceIso)
      }

      const { data, error } = await query
      if (error) {
        throw new Error(error.message)
      }

      const batch = (data ?? []) as AnalyticsRow[]
      rows.push(...batch)
      if (batch.length < PAGE_SIZE) break
    }

    let totalVisits = 0
    let totalDishClicks = 0
    let beuOrders = 0
    let callOrders = 0
    let generalBeuOrders = 0
    let generalCallOrders = 0

    const uniqueVisitorIds = new Set<string>()
    const dishMap = new Map<string, DishStats>()
    const dailyMap = new Map<string, DailyPoint>()

    for (const row of rows) {
      const dateKey = toLocalDateKey(row.created_at)
      let daily = dailyMap.get(dateKey)
      if (!daily) {
        daily = { date: dateKey, visits: 0, dish_clicks: 0, orders: 0 }
        dailyMap.set(dateKey, daily)
      }

      if (row.event_type === 'visit') {
        totalVisits += 1
        daily.visits += 1
        if (row.visitor_id) uniqueVisitorIds.add(row.visitor_id)
        continue
      }

      if (row.event_type === 'dish_click') {
        totalDishClicks += 1
        daily.dish_clicks += 1
        if (row.dish_name) {
          const existing = dishMap.get(row.dish_name) ?? {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          existing.clicks += 1
          if (!existing.category && row.category) existing.category = row.category
          dishMap.set(row.dish_name, existing)
        }
        continue
      }

      if (row.event_type === 'order_beu') {
        beuOrders += 1
        daily.orders += 1
        if (row.dish_name) {
          const existing = dishMap.get(row.dish_name) ?? {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          existing.beu_orders += 1
          existing.total_orders += 1
          if (!existing.category && row.category) existing.category = row.category
          dishMap.set(row.dish_name, existing)
        } else {
          generalBeuOrders += 1
        }
        continue
      }

      if (row.event_type === 'order_call') {
        callOrders += 1
        daily.orders += 1
        if (row.dish_name) {
          const existing = dishMap.get(row.dish_name) ?? {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          existing.call_orders += 1
          existing.total_orders += 1
          if (!existing.category && row.category) existing.category = row.category
          dishMap.set(row.dish_name, existing)
        } else {
          generalCallOrders += 1
        }
      }
    }

    const totalOrders = beuOrders + callOrders
    const conversionRate =
      totalVisits > 0 ? Math.round((totalOrders / totalVisits) * 1000) / 10 : 0

    const dishBreakdown = Array.from(dishMap.values()).sort(
      (a, b) =>
        b.total_orders - a.total_orders ||
        b.clicks - a.clicks ||
        a.dish_name.localeCompare(b.dish_name)
    )

    const dailyTrend = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30)

    const recentEvents = rows.slice(0, 25).map((row) => ({
      id: row.id,
      event_type: row.event_type,
      dish_name: row.dish_name,
      category: row.category,
      created_at: row.created_at,
    }))

    return NextResponse.json({
      range,
      totals: {
        totalVisits,
        uniqueVisitors: uniqueVisitorIds.size,
        totalDishClicks,
        totalOrders,
        beuOrders,
        callOrders,
        generalBeuOrders,
        generalCallOrders,
        conversionRate,
      },
      dishBreakdown,
      dailyTrend,
      recentEvents,
    })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load analytics.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}