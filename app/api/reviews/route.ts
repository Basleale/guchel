import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

type ReviewItem = {
  index: number
  name: string
  review: string
}

const REVIEWS_FILE = path.join(process.cwd(), 'public', 'reviews.txt')

function readReviews(): ReviewItem[] {
  if (!fs.existsSync(REVIEWS_FILE)) return []
  const raw = fs.readFileSync(REVIEWS_FILE, 'utf8').replace(/^\uFEFF/, '')
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return lines
    .map((line, i) => {
      const withoutIndex = line.replace(/^\d+\.\s*/, '')
      const sep = withoutIndex.indexOf(':')
      if (sep === -1) {
        return { index: i + 1, name: 'እንግዳ', review: withoutIndex }
      }
      return {
        index: i + 1,
        name: withoutIndex.slice(0, sep).trim() || 'እንግዳ',
        review: withoutIndex.slice(sep + 1).trim(),
      }
    })
    .reverse()
}

export async function GET() {
  try {
    return NextResponse.json({ reviews: readReviews() })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not read reviews.txt'
    return NextResponse.json({ reviews: [], error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const name = String(body?.name ?? '')
      .replace(/[\r\n:]+/g, ' ')
      .trim()
      .slice(0, 60)
    const review = String(body?.review ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 500)

    if (!name || !review) {
      return NextResponse.json({ error: 'እባክዎ ስምዎን እና አስተያየትዎን ያስገቡ።' }, { status: 400 })
    }

    const dir = path.dirname(REVIEWS_FILE)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    const existingLines = fs.existsSync(REVIEWS_FILE)
      ? fs
          .readFileSync(REVIEWS_FILE, 'utf8')
          .replace(/^\uFEFF/, '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
      : []

    const nextIndex = existingLines.length + 1
    existingLines.push(`${nextIndex}. ${name}: ${review}`)

    fs.writeFileSync(REVIEWS_FILE, existingLines.join('\n') + '\n', 'utf8')

    return NextResponse.json({ reviews: readReviews() }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not write to reviews.txt'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}