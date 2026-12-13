export type AnalyticsEventType = 'visit' | 'dish_click' | 'order_beu' | 'order_call'

type TrackEventInput = {
  event_type: AnalyticsEventType
  dish_name?: string | null
  category?: 'meat' | 'fasting' | string | null
}

const VISITOR_STORAGE_KEY = 'guchel_visitor_id'
const VISIT_SESSION_KEY = 'guchel_visit_logged'

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'server'
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY)
    if (existing && existing.length >= 8) return existing

    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `v_${crypto.randomUUID().replace(/-/g, '')}`
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`

    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated)
    return generated
  } catch {
    return `v_ephemeral_${Date.now().toString(36)}`
  }
}

export function trackAnalyticsEvent(input: TrackEventInput): void {
  if (typeof window === 'undefined') return

  const payload = JSON.stringify({
    event_type: input.event_type,
    dish_name: input.dish_name ?? null,
    category: input.category ?? null,
    visitor_id: getOrCreateVisitorId(),
  })

  try {
    if (
      (input.event_type === 'order_beu' || input.event_type === 'order_call') &&
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon('/api/analytics', blob)) return
    }

    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Never block user interaction on analytics failure
  }
}

export function trackSiteVisit(): void {
  if (typeof window === 'undefined') return
  try {
    if (window.sessionStorage.getItem(VISIT_SESSION_KEY) === '1') return
    window.sessionStorage.setItem(VISIT_SESSION_KEY, '1')
  } catch {
    // Proceed even if sessionStorage is unavailable
  }
  trackAnalyticsEvent({ event_type: 'visit' })
}