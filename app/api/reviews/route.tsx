import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

export type ReviewItem = {
  name: string
  review: string
  date: string
}

const REVIEWS_FILE = path.join(process.cwd(), 'public', 'reviews.txt')

async function readReviews(): Promise<ReviewItem[]> {
  try {
    const raw = await fs.readFile(REVIEWS_FILE, 'utf-8')
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|||').map((p) => p.trim())
        if (parts.length >= 2) {
          return {
            name: parts[0],
            review: parts[1],
            date: parts[2] || '',
          }
        }
        return { name: 'እንግዳ', review: line, date: '' }
      })
      .reverse()
  } catch {
    return []
  }
}

export async function GET() {
  const reviews = await readReviews()
  return NextResponse.json({ reviews })
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const name = String(body?.name ?? '').replace(/[\r\n|]+/g, ' ').trim().slice(0, 60)
    const review = String(body?.review ?? '').replace(/[\r\n|]+/g, ' ').trim().slice(0, 500)

    if (!name || !review) {
      return NextResponse.json({ error: 'Name and review are required.' }, { status: 400 })
    }

    const date = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })

    const line = `${name} ||| ${review} ||| ${date}\n`
    await fs.mkdir(path.dirname(REVIEWS_FILE), { recursive: true })
    await fs.appendFile(REVIEWS_FILE, line, 'utf-8')

    const reviews = await readReviews()
    return NextResponse.json({ reviews }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to save review.' }, { status: 500 })
  }
}