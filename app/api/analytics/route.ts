import { NextResponse } from 'next/server'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

type EventType = 'visit' | 'dish_click' | 'order_beu' | 'order_call'
type AnalyticsRange = '24h' | '7d' | '30d' | 'all'

type DbAnalyticsEvent = {
  id: number
  event_type: EventType
  dish_name: string | null
  category: string | null
  visitor_id: string | null
  created_at: string
}

const VALID_EVENT_TYPES = new Set<EventType>([
  'visit',
  'dish_click',
  'order_beu',
  'order_call',
])

const VALID_CATEGORIES = new Set(['meat', 'fasting', 'general'])

function parseRange(raw: string | null): AnalyticsRange {
  if (raw === '24h' || raw === '7d' || raw === '30d' || raw === 'all') {
    return raw
  }
  return '30d'
}

function getRangeStartIso(range: AnalyticsRange): string | null {
  const now = Date.now()
  if (range === '24h') return new Date(now - 24 * 60 * 60 * 1000).toISOString()
  if (range === '7d') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
  if (range === '30d') return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
  return null
}

function formatAddisDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const eventType = String(body?.event_type ?? '').trim() as EventType

    if (!VALID_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: 'Invalid event_type.' }, { status: 400 })
    }

    const rawDish = body?.dish_name
    const dishName =
      rawDish && String(rawDish).trim()
        ? String(rawDish).replace(/[\r\n]+/g, ' ').trim().slice(0, 120)
        : null

    const rawCategory = String(body?.category ?? '').trim().toLowerCase()
    const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : null

    const rawVisitor = body?.visitor_id
    const visitorId =
      rawVisitor && String(rawVisitor).trim()
        ? String(rawVisitor).trim().slice(0, 120)
        : null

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
    const message = err instanceof Error ? err.message : 'Failed to record event.'
    return NextResponse.json({ error: message }, { status: 500 })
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
        { error: 'Forbidden. Tier 1 access required.' },
        { status: 403 }
      )
    }

    const url = new URL(request.url)
    const range = parseRange(url.searchParams.get('range'))
    const startIso = getRangeStartIso(range)

    const supabase = getSupabaseAdmin()
    let query = supabase
      .from('analytics_events')
      .select('id, event_type, dish_name, category, visitor_id, created_at')
      .order('created_at', { ascending: false })
      .limit(10000)

    if (startIso) {
      query = query.gte('created_at', startIso)
    }

    const { data, error } = await query
    if (error) {
      throw new Error(error.message)
    }

    const rows = (data ?? []) as DbAnalyticsEvent[]

    let totalVisits = 0
    let totalDishClicks = 0
    let beuOrders = 0
    let callOrders = 0
    let generalBeuOrders = 0
    let generalCallOrders = 0

    const uniqueVisitors = new Set<string>()
    const dishMap = new Map<
      string,
      {
        dish_name: string
        category: string | null
        clicks: number
        beu_orders: number
        call_orders: number
        total_orders: number
      }
    >()

    const dailyMap = new Map<
      string,
      { date: string; visits: number; dish_clicks: number; orders: number }
    >()

    for (const row of rows) {
      const dayKey = formatAddisDate(row.created_at)
      let dayEntry = dailyMap.get(dayKey)
      if (!dayEntry) {
        dayEntry = { date: dayKey, visits: 0, dish_clicks: 0, orders: 0 }
        dailyMap.set(dayKey, dayEntry)
      }

      if (row.event_type === 'visit') {
        totalVisits += 1
        dayEntry.visits += 1
        if (row.visitor_id) uniqueVisitors.add(row.visitor_id)
      } else if (row.event_type === 'dish_click') {
        totalDishClicks += 1
        dayEntry.dish_clicks += 1
      } else if (row.event_type === 'order_beu') {
        beuOrders += 1
        dayEntry.orders += 1
        if (!row.dish_name) generalBeuOrders += 1
      } else if (row.event_type === 'order_call') {
        callOrders += 1
        dayEntry.orders += 1
        if (!row.dish_name) generalCallOrders += 1
      }

      if (row.dish_name) {
        let dishEntry = dishMap.get(row.dish_name)
        if (!dishEntry) {
          dishEntry = {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          dishMap.set(row.dish_name, dishEntry)
        }
        if (!dishEntry.category && row.category) {
          dishEntry.category = row.category
        }
        if (row.event_type === 'dish_click') {
          dishEntry.clicks += 1
        } else if (row.event_type === 'order_beu') {
          dishEntry.beu_orders += 1
          dishEntry.total_orders += 1
        } else if (row.event_type === 'order_call') {
          dishEntry.call_orders += 1
          dishEntry.total_orders += 1
        }
      }
    }

    const totalOrders = beuOrders + callOrders
    const conversionRate =
      totalVisits > 0 ? Number(((totalOrders / totalVisits) * 100).toFixed(1)) : 0

    const dishBreakdown = Array.from(dishMap.values()).sort((a, b) => {
      if (b.total_orders !== a.total_orders) return b.total_orders - a.total_orders
      if (b.clicks !== a.clicks) return b.clicks - a.clicks
      return a.dish_name.localeCompare(b.dish_name)
    })

    const dailyTrend = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30)

    // Strictly limit Recent Activity to Order clicks (BEU & Free Delivery / Call)
    const recentEvents = rows
      .filter(
        (row) => row.event_type === 'order_beu' || row.event_type === 'order_call'
      )
      .slice(0, 25)
      .map((row) => ({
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
        uniqueVisitors: uniqueVisitors.size,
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
    const message = err instanceof Error ? err.message : 'Failed to load analytics.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}