import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { getAlekaSession } from '@/lib/aleka-auth'
import { getSupabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

export type NewsfeedPost = {
  id: string
  title: string
  body: string
  image_url: string | null
  author: string
  created_at: string
  updated_at: string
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

async function fetchPosts(): Promise<NewsfeedPost[]> {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('newsfeed_posts')
    .select('id, title, body, image_url, author, created_at, updated_at')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []) as NewsfeedPost[]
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

function normalizeOptionalImageUrl(raw: unknown): string | null {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return null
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

export async function GET() {
  try {
    const posts = await fetchPosts()
    return NextResponse.json({ posts })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load newsfeed.'
    return NextResponse.json({ posts: [], error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const { error, session } = await requireAdmin()
    if (error || !session) return error!

    const contentType = request.headers.get('content-type') || ''
    let title = ''
    let postBody = ''
    let imageUrl: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      title = String(formData.get('title') ?? '').trim().slice(0, 140)
      postBody = String(formData.get('body') ?? '').trim().slice(0, 2000)

      const fileEntry = formData.get('image')
      if (fileEntry instanceof File && fileEntry.size > 0) {
        imageUrl = await uploadNewsfeedImage(fileEntry)
      } else {
        imageUrl = normalizeOptionalImageUrl(formData.get('image_url'))
      }
    } else {
      const json = await request.json().catch(() => null)
      title = String(json?.title ?? '').trim().slice(0, 140)
      postBody = String(json?.body ?? '').trim().slice(0, 2000)
      imageUrl = normalizeOptionalImageUrl(json?.image_url)
    }

    if (!postBody && !imageUrl) {
      return NextResponse.json(
        { error: 'Please provide post text or upload an image.' },
        { status: 400 }
      )
    }

    const supabase = getSupabaseAdmin()
    const { error: insertError } = await supabase.from('newsfeed_posts').insert({
      title,
      body: postBody,
      image_url: imageUrl,
      author: session.username,
    })

    if (insertError) {
      if (imageUrl) await deleteBlobIfManaged(imageUrl)
      throw new Error(insertError.message)
    }

    const posts = await fetchPosts()
    return NextResponse.json({ posts }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to publish post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { error } = await requireAdmin()
    if (error) return error

    const contentType = request.headers.get('content-type') || ''
    let id = ''
    let title: string | undefined
    let postBody: string | undefined
    let newImageFile: File | null = null
    let removeImage = false
    let explicitImageUrl: string | null | undefined

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      id = String(formData.get('id') ?? '').trim()
      if (formData.has('title')) {
        title = String(formData.get('title') ?? '').trim().slice(0, 140)
      }
      if (formData.has('body')) {
        postBody = String(formData.get('body') ?? '').trim().slice(0, 2000)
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
        title = String(json.title).trim().slice(0, 140)
      }
      if (json?.body !== undefined) {
        postBody = String(json.body).trim().slice(0, 2000)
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

    let nextImageUrl: string | null = existing.image_url
    let uploadedUrl: string | null = null

    if (newImageFile) {
      uploadedUrl = await uploadNewsfeedImage(newImageFile)
      nextImageUrl = uploadedUrl
    } else if (removeImage) {
      nextImageUrl = null
    } else if (explicitImageUrl !== undefined) {
      nextImageUrl = explicitImageUrl
    }

    const nextBody = postBody !== undefined ? postBody : existing.body
    const nextTitle = title !== undefined ? title : existing.title

    if (!nextBody && !nextImageUrl) {
      if (uploadedUrl) await deleteBlobIfManaged(uploadedUrl)
      return NextResponse.json(
        { error: 'Post must have either text or an image.' },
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

    const posts = await fetchPosts()
    return NextResponse.json({ posts })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { error } = await requireAdmin()
    if (error) return error

    const body = await request.json().catch(() => null)
    const url = new URL(request.url)
    const id = String(body?.id ?? url.searchParams.get('id') ?? '').trim()

    if (!id) {
      return NextResponse.json({ error: 'Post ID is required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    const { data: existing, error: findError } = await supabase
      .from('newsfeed_posts')
      .select('id, image_url')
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

    const posts = await fetchPosts()
    return NextResponse.json({ posts })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete post.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}