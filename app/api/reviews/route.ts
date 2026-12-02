import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

type ReviewItem = {
  index: number
  name: string
  review: string
}

const BIN_ID = process.env.JSONBIN_BIN_ID
const MASTER_KEY = process.env.JSONBIN_MASTER_KEY

function getBinUrl() {
  if (!BIN_ID || !MASTER_KEY) {
    throw new Error('Missing JSONBIN_BIN_ID or JSONBIN_MASTER_KEY environment variables.')
  }
  return `https://api.jsonbin.io/v3/b/${BIN_ID}`
}

async function fetchReviews(): Promise<ReviewItem[]> {
  const res = await fetch(`${getBinUrl()}/latest`, {
    method: 'GET',
    headers: {
      'X-Master-Key': MASTER_KEY!,
    },
    cache: 'no-store',
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`JSONBin read failed (${res.status}): ${text}`)
  }

  const data = await res.json()
  const list = Array.isArray(data?.record?.reviews) ? data.record.reviews : []

  return list.map((item: Partial<ReviewItem>, i: number) => ({
    index: typeof item.index === 'number' ? item.index : i + 1,
    name: String(item.name ?? 'እንግዳ'),
    review: String(item.review ?? ''),
  }))
}

async function saveReviews(reviews: ReviewItem[]): Promise<void> {
  const res = await fetch(getBinUrl(), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': MASTER_KEY!,
    },
    body: JSON.stringify({ reviews }),
    cache: 'no-store',
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`JSONBin write failed (${res.status}): ${text}`)
  }
}

export async function GET() {
  try {
    const reviews = await fetchReviews()
    return NextResponse.json({ reviews: [...reviews].reverse() })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load reviews.'
    return NextResponse.json({ reviews: [], error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500)

    if (!name || !review) {
      return NextResponse.json({ error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' }, { status: 400 })
    }

    const existing = await fetchReviews()
    const updated: ReviewItem[] = [
      ...existing,
      {
        index: existing.length + 1,
        name,
        review,
      },
    ]

    await saveReviews(updated)

    return NextResponse.json({ reviews: [...updated].reverse() }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}