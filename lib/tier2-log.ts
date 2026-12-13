import { getSupabaseAdmin } from '@/lib/supabase'

export type Tier2LogSection = 'menu' | 'newsfeed' | 'reviews'

export type Tier2ActivityLogEntry = {
  id: string
  admin_username: string
  section: Tier2LogSection
  action: string
  target_label: string | null
  details: string | null
  created_at: string
}

type SessionLike = {
  username: string
  role: 'tier1' | 'tier2'
} | null

export async function logTier2Activity(
  session: SessionLike,
  entry: {
    section: Tier2LogSection
    action: string
    targetLabel?: string | null
    details?: string | null
  }
): Promise<void> {
  if (!session || session.role !== 'tier2') return

  try {
    const supabase = getSupabaseAdmin()
    const targetLabel = entry.targetLabel
      ? String(entry.targetLabel).trim().slice(0, 180)
      : null
    const details = entry.details
      ? String(entry.details).trim().slice(0, 500)
      : null

    await supabase.from('tier2_activity_logs').insert({
      admin_username: session.username,
      section: entry.section,
      action: entry.action,
      target_label: targetLabel,
      details,
    })
  } catch (err) {
    console.error('[tier2-log] Failed to record Tier 2 activity:', err)
  }
}