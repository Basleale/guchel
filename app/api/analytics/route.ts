import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { getAlekaSession } from '@/lib/aleka-auth'

export const dynamic = 'force-dynamic'

type EventType = 'visit' | 'dish_click' | 'order_beu' | 'order_call'
type RangeType = '24h' | '7d' | '30d' | 'all'

const VALID_EVENT_TYPES = new Set<EventType>([
  'visit',
  'dish_click',
  'order_beu',
  'order_call',
])
const VALID_RANGES = new Set<RangeType>(['24h', '7d', '30d', 'all'])

type AnalyticsRow = {
  id: number
  event_type: string | null
  dish_name: string | null
  category: string | null
  visitor_id: string | null
  created_at: string | null
}

function getRangeStartIso(range: RangeType): string | null {
  const now = Date.now()
  if (range === '24h') return new Date(now - 24 * 60 * 60 * 1000).toISOString()
  if (range === '7d') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
  if (range === '30d') return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
  return null
}

function toAddisDateKey(iso: string | null): string {
  if (!iso) return 'unknown'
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const eventType = String(body?.event_type || '').trim() as EventType

    if (!VALID_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: 'Invalid event type.' }, { status: 400 })
    }

    const dishName =
      typeof body?.dish_name === 'string' && body.dish_name.trim()
        ? body.dish_name.trim().slice(0, 140)
        : null
    const category =
      typeof body?.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 40)
        : null
    const visitorId =
      typeof body?.visitor_id === 'string' && body.visitor_id.trim()
        ? body.visitor_id.trim().slice(0, 128)
        : null

    const { error } = await supabaseAdmin.from('analytics_events').insert({
      event_type: eventType,
      dish_name: dishName,
      category,
      visitor_id: visitorId,
    })

    if (error) throw error

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    console.error('POST /api/analytics error:', err)
    const detail =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err)
    return NextResponse.json({ error: 'Failed to record event.', detail }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getAlekaSession()
    if (!session || session.role !== 'tier1') {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const rawRange = (new URL(request.url).searchParams.get('range') || '30d') as RangeType
    const range: RangeType = VALID_RANGES.has(rawRange) ? rawRange : '30d'
    const startIso = getRangeStartIso(range)

    let query = supabaseAdmin
      .from('analytics_events')
      .select('id, event_type, dish_name, category, visitor_id, created_at')
      .order('created_at', { ascending: false })
      .limit(10000)

    if (startIso) {
      query = query.gte('created_at', startIso)
    }

    const { data, error } = await query
    if (error) throw error

    const rows = (data ?? []) as AnalyticsRow[]

    let totalVisits = 0
    let totalDishClicks = 0
    let beuOrders = 0
    let callOrders = 0
    let generalBeuOrders = 0
    let generalCallOrders = 0

    const uniqueVisitorSet = new Set<string>()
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
    const recentEvents: {
      id: number
      event_type: EventType
      dish_name: string | null
      category: string | null
      created_at: string
    }[] = []

    for (const row of rows) {
      const evType = row.event_type as EventType | null
      if (!evType || !VALID_EVENT_TYPES.has(evType)) continue

      const dateKey = toAddisDateKey(row.created_at)
      let day = dailyMap.get(dateKey)
      if (!day) {
        day = { date: dateKey, visits: 0, dish_clicks: 0, orders: 0 }
        dailyMap.set(dateKey, day)
      }

      if (evType === 'visit') {
        totalVisits += 1
        day.visits += 1
        if (row.visitor_id) uniqueVisitorSet.add(row.visitor_id)
      } else if (evType === 'dish_click') {
        totalDishClicks += 1
        day.dish_clicks += 1
        if (row.dish_name) {
          const entry = dishMap.get(row.dish_name) ?? {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          entry.clicks += 1
          if (!entry.category && row.category) entry.category = row.category
          dishMap.set(row.dish_name, entry)
        }
      } else if (evType === 'order_beu' || evType === 'order_call') {
        const isBeu = evType === 'order_beu'
        if (isBeu) beuOrders += 1
        else callOrders += 1
        day.orders += 1

        if (row.dish_name) {
          const entry = dishMap.get(row.dish_name) ?? {
            dish_name: row.dish_name,
            category: row.category,
            clicks: 0,
            beu_orders: 0,
            call_orders: 0,
            total_orders: 0,
          }
          if (isBeu) entry.beu_orders += 1
          else entry.call_orders += 1
          entry.total_orders += 1
          if (!entry.category && row.category) entry.category = row.category
          dishMap.set(row.dish_name, entry)
        } else {
          if (isBeu) generalBeuOrders += 1
          else generalCallOrders += 1
        }

        if (recentEvents.length < 25) {
          recentEvents.push({
            id: row.id,
            event_type: evType,
            dish_name: row.dish_name,
            category: row.category,
            created_at: row.created_at ?? new Date().toISOString(),
          })
        }
      }
    }

    const totalOrders = beuOrders + callOrders
    const conversionRate =
      totalVisits > 0 ? Math.round((totalOrders / totalVisits) * 1000) / 10 : 0

    const dishBreakdown = Array.from(dishMap.values()).sort(
      (a, b) => b.total_orders - a.total_orders || b.clicks - a.clicks
    )

    const dailyTrend = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30)

    return NextResponse.json(
      {
        range,
        totals: {
          totalVisits,
          uniqueVisitors: uniqueVisitorSet.size,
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
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    console.error('GET /api/analytics error:', err)
    const detail =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err)
    return NextResponse.json(
      { error: 'Failed to load analytics.', detail },
      { status: 500 }
    )
  }
}