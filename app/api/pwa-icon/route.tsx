import fs from 'fs'
import path from 'path'
import { ImageResponse } from 'next/og'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALLOWED_SIZES = new Set([180, 192, 512])

function getLogoDataUri(): string | null {
  try {
    const logoPath = path.join(process.cwd(), 'public', 'Mlog.png')
    if (!fs.existsSync(logoPath)) return null
    const buffer = fs.readFileSync(logoPath)
    return `data:image/png;base64,${buffer.toString('base64')}`
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const rawSize = Number(url.searchParams.get('size') ?? 512)
  const size = ALLOWED_SIZES.has(rawSize) ? rawSize : 512
  const variant = url.searchParams.get('variant') === 'admin' ? 'admin' : 'public'
  const isMaskable = url.searchParams.get('maskable') === '1'

  const logoSrc = getLogoDataUri()

  // Android maskable icons require extra outer safe-zone padding (~20%)
  const logoSize = Math.round(size * (isMaskable ? 0.62 : 0.74))
  const borderRadius = isMaskable ? 0 : Math.round(size * 0.22)
  const ringInset = Math.round(size * (isMaskable ? 0.1 : 0.055))
  const badgeFontSize = Math.max(12, Math.round(size * 0.075))
  const badgePadY = Math.max(3, Math.round(size * 0.018))
  const badgePadX = Math.max(10, Math.round(size * 0.06))
  const badgeBottom = Math.round(size * (isMaskable ? 0.14 : 0.075))

  const bgGradient =
    variant === 'admin'
      ? 'linear-gradient(155deg, #2d180c 0%, #190d06 58%, #0e0703 100%)'
      : 'linear-gradient(155deg, #3a1f10 0%, #221108 58%, #130904 100%)'

  const ringColor =
    variant === 'admin' ? 'rgba(166, 201, 0, 0.52)' : 'rgba(232, 184, 120, 0.45)'

  const response = new ImageResponse(
    (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          background: bgGradient,
          borderRadius: `${borderRadius}px`,
          overflow: 'hidden',
        }}
      >
        {/* Subtle inner border ring */}
        <div
          style={{
            position: 'absolute',
            top: `${ringInset}px`,
            right: `${ringInset}px`,
            bottom: `${ringInset}px`,
            left: `${ringInset}px`,
            borderRadius: isMaskable ? '9999px' : `${Math.round(size * 0.17)}px`,
            border: `${Math.max(2, Math.round(size * 0.008))}px solid ${ringColor}`,
            display: 'flex',
          }}
        />

        {/* Brand logo or fallback monogram */}
        {logoSrc ? (
          <img
            src={logoSrc}
            width={logoSize}
            height={logoSize}
            alt="Guchel Ma'ed"
            style={{
              width: `${logoSize}px`,
              height: `${logoSize}px`,
              objectFit: 'contain',
              marginBottom: variant === 'admin' ? `${Math.round(size * 0.07)}px` : '0px',
            }}
          />
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f5d9b0',
              fontSize: `${Math.round(size * 0.36)}px`,
              fontWeight: 700,
              fontFamily: 'Georgia, serif',
            }}
          >
            GM
          </div>
        )}

        {/* Distinct ADMIN pill for /aleka home-screen app */}
        {variant === 'admin' && (
          <div
            style={{
              position: 'absolute',
              bottom: `${badgeBottom}px`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: `${badgePadY}px ${badgePadX}px`,
              borderRadius: '9999px',
              background: '#a6c900',
              color: '#1b1107',
              fontSize: `${badgeFontSize}px`,
              fontWeight: 800,
              letterSpacing: '0.12em',
              fontFamily: 'Arial, sans-serif',
            }}
          >
            ADMIN
          </div>
        )}
      </div>
    ),
    {
      width: size,
      height: size,
    }
  )

  response.headers.set('Cache-Control', 'public, max-age=3600, must-revalidate')
  return response
}