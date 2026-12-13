import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { logTier2Activity } from '@/lib/tier2-log'

export const dynamic = 'force-dynamic'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

export type DbNewsfeedPost = {
  id: string
  title: string
  body: string
  image_url: string | null
  author: string
  created_at: string
  updated_at: string
}

function normalizeOptionalImageUrl(raw: unknown): string | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null
  if (trimmed.startsWith('/')) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

function getSafeExtension(file: File): string {
  const byType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
  }
  if (byType[file.type]) return byType[file.type]
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '')
  return ext || 'jpg'
}

async function uploadNewsfeedImage(file: File): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('Missing BLOB_READ_WRITE_TOKEN environment variable.')
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Unsupported image format. Use JPG, PNG, WebP, GIF, or AVIF.')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image is too large. Maximum size is 5 MB.')
  }

  const ext = getSafeExtension(file)
  const pathname = `newsfeed/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const blob = await put(pathname, file, {
    access: 'public',
    addRandomSuffix: true,
    contentType: file.type,
  })

  return blob.url
}

async function deleteBlobIfManaged(url: string | null | undefined): Promise<void> {
  if (!url || !process.env.BLOB_READ_WRITE_TOKEN) return
  if (!url.includes('.blob.vercel-storage.com')) return
  try {
    await del(url)
  } catch {
    // Ignore already-deleted or unreachable blob errors
  }
}

async function requireAdmin() {
  const session = await getAlekaSession()
  if (!session) {
    return {
      error: NextResponse.json({ error: 'Unauthorized.' }, { status: 401 }),
      session: null,
    }
  }
  return { error: null, session }
}

function getPostLabel(title: string, body: string, hasImage: boolean): string {
  const cleanTitle = title.trim()
  if (cleanTitle) return cleanTitle.slice(0, 120)
  const cleanBody = body.replace(/\s+/g, ' ').trim()
  if (cleanBody) return cleanBody.slice(0, 80)
  return hasImage ? 'Photo Post' : 'Untitled Post'
}

async function fetchPostsPayload() {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('newsfeed_posts')
    .select('id, title, body, image_url, author, created_at, updated_at')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return {
    posts: (data ?? []) as DbNewsfeedPost[],
  }
}

export async function GET() {
  try {
    const payload = await fetchPostsPayload()
    return NextResponse.json(payload)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load newsfeed.'
    return NextResponse.json({ posts: [], error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  let uploadedUrl: string | null = null

  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const contentType = request.headers.get('content-type') || ''
    let rawTitle: unknown
    let rawBody: unknown
    let imageUrl: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      rawTitle = formData.get('title')
      rawBody = formData.get('body')

      const fileEntry = formData.get('image')
      if (fileEntry instanceof File && fileEntry.size > 0) {
        uploadedUrl = await uploadNewsfeedImage(fileEntry)
        imageUrl = uploadedUrl
      } else {
        imageUrl = normalizeOptionalImageUrl(formData.get('image_url'))
      }
    } else {
      const json = await request.json().catch(() => null)
      rawTitle = json?.title
      rawBody = json?.body
      imageUrl = normalizeOptionalImageUrl(json?.image_url)
    }

    const title = String(rawTitle ?? '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 140)
    const body = String(rawBody ?? '').trim().slice(0, 2000)

    if (!title && !body && !imageUrl) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json(
        { error: 'Please provide a title, text, or photo.' },
        { status: 400 }
      )
    }

    const now = new Date().toISOString()
    const supabase = getSupabaseAdmin()

    const { error: insertError } = await supabase.from('newsfeed_posts').insert({
      title,
      body,
      image_url: imageUrl,
      author: session.username,
      updated_at: now,
    })

    if (insertError) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      throw new Error(insertError.message)
    }

    const detailsParts: string[] = []
    if (body) {
      detailsParts.push(body.replace(/\s+/g, ' ').slice(0, 140))
    }
    if (imageUrl) {
      detailsParts.push('Includes photo')
    }

    await logTier2Activity(session, {
      section: 'newsfeed',
      action: 'Published Post',
      targetLabel: getPostLabel(title, body, Boolean(imageUrl)),
      details: detailsParts.length > 0 ? detailsParts.join(' · ') : 'Published to ምን አዲስ?',
    })

    const payload = await fetchPostsPayload()
    return NextResponse.json(payload, { status: 201 })
  } catch (err) {
    if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
    const message = err instanceof Error ? err.message : 'Failed to publish post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  let uploadedUrl: string | null = null

  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const contentType = request.headers.get('content-type') || ''
    let id = ''
    let titleRaw: unknown
    let bodyRaw: unknown
    let hasTitle = false
    let hasBody = false
    let newImageFile: File | null = null
    let removeImage = false
    let explicitImageUrl: string | null | undefined

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      id = String(formData.get('id') ?? '').trim()
      if (formData.has('title')) {
        hasTitle = true
        titleRaw = formData.get('title')
      }
      if (formData.has('body')) {
        hasBody = true
        bodyRaw = formData.get('body')
      }
      removeImage = String(formData.get('remove_image') ?? '') === 'true'
      const fileEntry = formData.get('image')
      if (fileEntry instanceof File && fileEntry.size > 0) {
        newImageFile = fileEntry
      } else if (formData.has('image_url')) {
        explicitImageUrl = normalizeOptionalImageUrl(formData.get('image_url'))
      }
    } else {
      const json = await request.json().catch(() => null)
      id = String(json?.id ?? '').trim()
      if (json?.title !== undefined) {
        hasTitle = true
        titleRaw = json.title
      }
      if (json?.body !== undefined) {
        hasBody = true
        bodyRaw = json.body
      }
      removeImage = Boolean(json?.remove_image)
      if (json?.image_url !== undefined) {
        explicitImageUrl = normalizeOptionalImageUrl(json.image_url)
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'Post ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('newsfeed_posts')
      .select('id, title, body, image_url')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 })
    }

    const nextTitle = hasTitle
      ? String(titleRaw ?? '')
          .replace(/[\r\n]+/g, ' ')
          .trim()
          .slice(0, 140)
      : existing.title

    const nextBody = hasBody
      ? String(bodyRaw ?? '').trim().slice(0, 2000)
      : existing.body

    let nextImageUrl: string | null = existing.image_url
    if (newImageFile) {
      uploadedUrl = await uploadNewsfeedImage(newImageFile)
      nextImageUrl = uploadedUrl
    } else if (removeImage) {
      nextImageUrl = null
    } else if (explicitImageUrl !== undefined) {
      nextImageUrl = explicitImageUrl
    }

    if (!nextTitle && !nextBody && !nextImageUrl) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json(
        { error: 'Post cannot be completely empty.' },
        { status: 400 }
      )
    }

    const { error: updateError } = await supabase
      .from('newsfeed_posts')
      .update({
        title: nextTitle,
        body: nextBody,
        image_url: nextImageUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (updateError) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      throw new Error(updateError.message)
    }

    if (existing.image_url && existing.image_url !== nextImageUrl) {
      await deleteBlobIfManaged(existing.image_url)
    }

    const changes: string[] = []
    if (nextTitle !== existing.title) changes.push('Updated title')
    if (nextBody !== existing.body) changes.push('Updated text')
    if (nextImageUrl !== existing.image_url) {
      changes.push(nextImageUrl ? 'Updated photo' : 'Removed photo')
    }

    await logTier2Activity(session, {
      section: 'newsfeed',
      action: 'Edited Post',
      targetLabel: getPostLabel(nextTitle, nextBody, Boolean(nextImageUrl)),
      details: changes.length > 0 ? changes.join(' · ') : 'Saved post changes',
    })

    const payload = await fetchPostsPayload()
    return NextResponse.json(payload)
  } catch (err) {
    if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
    const message = err instanceof Error ? err.message : 'Failed to update post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error

    const json = await request.json().catch(() => null)
    const url = new URL(request.url)
    const id = String(json?.id ?? url.searchParams.get('id') ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Post ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('newsfeed_posts')
      .select('id, title, body, image_url')
      .eq('id', id)
      .maybeSingle()

    if (findError) throw new Error(findError.message)
    if (!existing) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 })
    }

    const { error: deleteError } = await supabase
      .from('newsfeed_posts')
      .delete()
      .eq('id', id)

    if (deleteError) {
      throw new Error(deleteError.message)
    }

    if (existing.image_url) {
      await deleteBlobIfManaged(existing.image_url)
    }

    await logTier2Activity(session, {
      section: 'newsfeed',
      action: 'Deleted Post',
      targetLabel: getPostLabel(
        existing.title ?? '',
        existing.body ?? '',
        Boolean(existing.image_url)
      ),
      details: existing.image_url ? 'Removed post and attached photo' : 'Removed text post',
    })

    const payload = await fetchPostsPayload()
    return NextResponse.json(payload)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}