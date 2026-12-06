import { NextResponse } from 'next/server'
import crypto from 'node:crypto'

export const dynamic = 'force-dynamic'

type StoredReviewItem = {
  id: string
  index: number
  name: string
  review: string
  token?: string
}

type PublicReviewItem = {
  id: string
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

function toPublicReviews(reviews: StoredReviewItem[]): PublicReviewItem[] {
  return [...reviews]
    .map((item, i) => ({
      id: item.id,
      index: i + 1,
      name: item.name,
      review: item.review,
    }))
    .reverse()
}

async function fetchStoredReviews(): Promise<StoredReviewItem[]> {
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

  return list.map((item: Partial<StoredReviewItem>, i: number) => ({
    id: typeof item.id === 'string' && item.id.trim() ? item.id : `legacy-${i + 1}`,
    index: i + 1,
    name: String(item.name ?? 'እንግዳ'),
    review: String(item.review ?? ''),
    ...(typeof item.token === 'string' && item.token ? { token: item.token } : {}),
  }))
}

async function saveStoredReviews(reviews: StoredReviewItem[]): Promise<void> {
  const normalized = reviews.map((item, i) => ({
    ...item,
    index: i + 1,
  }))

  const res = await fetch(getBinUrl(), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Master-Key': MASTER_KEY!,
    },
    body: JSON.stringify({ reviews: normalized }),
    cache: 'no-store',
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`JSONBin write failed (${res.status}): ${text}`)
  }
}

export async function GET() {
  try {
    const reviews = await fetchStoredReviews()
    return NextResponse.json({ reviews: toPublicReviews(reviews) })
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

    const existing = await fetchStoredReviews()
    const id = crypto.randomUUID()
    const token = crypto.randomUUID()

    const updated: StoredReviewItem[] = [
      ...existing,
      {
        id,
        index: existing.length + 1,
        name,
        review,
        token,
      },
    ]

    await saveStoredReviews(updated)

    return NextResponse.json(
      {
        reviews: toPublicReviews(updated),
        created: { id, token },
      },
      { status: 201 }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()
    const token = String(body?.token ?? '').trim()
    const name = String(body?.name ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500)

    if (!id || !token) {
      return NextResponse.json({ error: 'ይህን አስተያየት ለማስተካከል ፈቃድ የለዎትም።' }, { status: 403 })
    }
    if (!name || !review) {
      return NextResponse.json({ error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' }, { status: 400 })
    }

    const existing = await fetchStoredReviews()
    const targetIndex = existing.findIndex((item) => item.id === id)

    if (targetIndex === -1) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }
    if (!existing[targetIndex].token || existing[targetIndex].token !== token) {
      return NextResponse.json({ error: 'ይህን አስተያየት ለማስተካከል ፈቃድ የለዎትም።' }, { status: 403 })
    }

    const updated = existing.map((item, idx) =>
      idx === targetIndex ? { ...item, name, review } : item
    )

    await saveStoredReviews(updated)

    return NextResponse.json({ reviews: toPublicReviews(updated) })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not update review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const id = String(body?.id ?? '').trim()
    const token = String(body?.token ?? '').trim()

    if (!id || !token) {
      return NextResponse.json({ error: 'ይህን አስተያየት ለመሰረዝ ፈቃድ የለዎትም።' }, { status: 403 })
    }

    const existing = await fetchStoredReviews()
    const target = existing.find((item) => item.id === id)

    if (!target) {
      return NextResponse.json({ error: 'አስተያየቱ አልተገኘም።' }, { status: 404 })
    }
    if (!target.token || target.token !== token) {
      return NextResponse.json({ error: 'ይህን አስተያየት ለመሰረዝ ፈቃድ የለዎትም።' }, { status: 403 })
    }

    const updated = existing
      .filter((item) => item.id !== id)
      .map((item, i) => ({ ...item, index: i + 1 }))

    await saveStoredReviews(updated)

    return NextResponse.json({ reviews: toPublicReviews(updated) })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not delete review.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}