'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import PwaInstallButton from '@/components/PwaInstallButton'

type ReviewItem = {
  id: string
  index: number
  name: string
  review: string
  created_at?: string
  can_edit?: boolean
}

type MenuItem = {
  id: string
  category: 'meat' | 'fasting'
  name: string
  price: string
  beu_url: string
  beu_available?: boolean
  thumbnail_url?: string | null
}

type NewsfeedPost = {
  id: string
  title: string
  body: string
  image_url: string | null
  author: string
  created_at: string
}

type PublicAssetVersions = {
  buildVersion: string
  files: Record<string, string>
}

type AnalyticsEventType = 'visit' | 'dish_click' | 'order_beu' | 'order_call'

type DeliveryCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'within'; distanceKm: number }
  | { status: 'outside'; distanceKm: number }
  | { status: 'denied' }
  | { status: 'unsupported' }

const DEFAULT_BEU_URL = 'https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J'
const GUCHEL_COORDS = { lat: 9.0107221, lng: 38.8529788 }
const DELIVERY_RADIUS_KM = 2
const LOUNGE_RADIUS_METERS = 10
const LIVE_SYNC_INTERVAL_MS = 4500
const REVIEW_TOKENS_STORAGE_KEY = 'guchel_review_tokens'
const VISITOR_ID_STORAGE_KEY = 'guchel_visitor_id'
const DEVICE_ID_STORAGE_KEY = 'guchel_device_id'
const DEVICE_BACKUP_COOKIE = 'guchel_device_backup'
const ASSET_BUILD_STORAGE_KEY = 'guchel_assets_build_v1'
const ASSET_FILES_STORAGE_KEY = 'guchel_assets_files_v1'

const fastingImages = ['/Fast 4.png', '/Fast 2.png', '/Fast 3.png', '/Fast 1.png']
const meatImages = ['/Fisk 3.png', '/Fisk 1.png', '/Fisk 2.png', '/Fisk 4.png']

const fallbackMeatMenu: MenuItem[] = [
  { id: 'seed-m1', category: 'meat', name: 'ጥብስ ፍርፍር እና ዱለት', price: '817 ብር', beu_url: 'https://share.beudelivery.com/2vejAEBU2JlsM9eR0Rxq', beu_available: true, thumbnail_url: null },
  { id: 'seed-m2', category: 'meat', name: 'አፋኝ', price: '450 ብር', beu_url: 'https://share.beudelivery.com/OL6Mby6UR23UmxMd4y2Y', beu_available: true, thumbnail_url: null },
  { id: 'seed-m3', category: 'meat', name: 'ጥብስ', price: '500 ብር', beu_url: 'https://share.beudelivery.com/195x0JMUXLNUMaGLAVgv', beu_available: true, thumbnail_url: null },
  { id: 'seed-m4', category: 'meat', name: 'ቀይ ሥጋ ወጥ', price: '450 ብር', beu_url: 'https://share.beudelivery.com/Z8m1AQvUBevT7rKp0MLN', beu_available: true, thumbnail_url: null },
  { id: 'seed-m5', category: 'meat', name: 'ምንቸት', price: '410 ብር', beu_url: 'https://share.beudelivery.com/Pa8r4NDUEpgINvO80vKJ', beu_available: true, thumbnail_url: null },
  { id: 'seed-m6', category: 'meat', name: 'ዱለት', price: '450 ብር', beu_url: 'https://share.beudelivery.com/MVD1b5OUXDLU58RVAnvz', beu_available: true, thumbnail_url: null },
  { id: 'seed-m7', category: 'meat', name: 'ቋንጣ ፍርፍር', price: '500 ብር', beu_url: 'https://share.beudelivery.com/xq674WBUM36s8mVgbOeX', beu_available: true, thumbnail_url: null },
  { id: 'seed-m8', category: 'meat', name: 'እንቁላል በሥጋ', price: '410 ብር', beu_url: 'https://share.beudelivery.com/EmBRALzUdXDiLPpqbq1D', beu_available: true, thumbnail_url: null },
  { id: 'seed-m9', category: 'meat', name: 'ወላንዶ', price: '450 ብር', beu_url: 'https://share.beudelivery.com/VY1W0KvUoezIBoEkABXN', beu_available: true, thumbnail_url: null },
  { id: 'seed-m10', category: 'meat', name: 'ጨጨብሳ', price: '280 ብር', beu_url: 'https://share.beudelivery.com/pk3n47rUJ37u3wEwbWw9', beu_available: true, thumbnail_url: null },
  { id: 'seed-m11', category: 'meat', name: 'ጥብስ ፍርፍር', price: '450 ብር', beu_url: 'https://share.beudelivery.com/5Ldn0VVUewDsNY6Y0myN', beu_available: true, thumbnail_url: null },
  { id: 'seed-m12', category: 'meat', name: 'ጥብስ፣ ዱለት እና እንቁላል በሥጋ', price: '1100 ብር', beu_url: 'https://share.beudelivery.com/M6ED0Y1Ue7OsYVEo025Z', beu_available: true, thumbnail_url: null },
  { id: 'seed-m13', category: 'meat', name: 'እንቁላል ፍርፍር', price: '360 ብር', beu_url: 'https://share.beudelivery.com/3xr90RxUgZdUJ1BB4epy', beu_available: true, thumbnail_url: null },
]

const fallbackFastingMenu: MenuItem[] = [
  { id: 'seed-f1', category: 'fasting', name: 'ሶያ ጥብስ', price: '350 ብር', beu_url: 'https://share.beudelivery.com/RqMgblVUGkof1gvlA1x5', beu_available: true, thumbnail_url: null },
  { id: 'seed-f2', category: 'fasting', name: 'የጾም ኮምቦ', price: '460 ብር', beu_url: 'https://share.beudelivery.com/nqeM4MpUNePcKDWKbrQd', beu_available: true, thumbnail_url: null },
  { id: 'seed-f3', category: 'fasting', name: 'ፍርፍር', price: '240 ብር', beu_url: 'https://share.beudelivery.com/9Peq03YUKmMIgVg54Elx', beu_available: true, thumbnail_url: null },
  { id: 'seed-f4', category: 'fasting', name: 'ድርቆሽ ፍርፍር', price: '340 ብር', beu_url: 'https://share.beudelivery.com/pk3n47rUJ37u3X3GbWw9', beu_available: true, thumbnail_url: null },
  { id: 'seed-f5', category: 'fasting', name: 'ስፔሻል ፉል', price: '360 ብር', beu_url: 'https://share.beudelivery.com/195x0JMUXLNUMkj2AVgv', beu_available: true, thumbnail_url: null },
  { id: 'seed-f6', category: 'fasting', name: 'ፓስታ በሶስ', price: '320 ብር', beu_url: 'https://share.beudelivery.com/1avR0P3U3mysXV3zABne', beu_available: true, thumbnail_url: null },
  { id: 'seed-f7', category: 'fasting', name: 'በያይነት', price: '500 ብር', beu_url: DEFAULT_BEU_URL, beu_available: true, thumbnail_url: null },
  { id: 'seed-f8', category: 'fasting', name: 'ሽሮ በሰላጣ', price: '550 ብር', beu_url: 'https://share.beudelivery.com/naGNbokUyK6IZOYebXyD', beu_available: true, thumbnail_url: null },
  { id: 'seed-f9', category: 'fasting', name: 'ድንች ወጥ', price: '270 ብር', beu_url: DEFAULT_BEU_URL, beu_available: true, thumbnail_url: null },
  { id: 'seed-f10', category: 'fasting', name: 'ምስር ወጥ', price: '360 ብር', beu_url: DEFAULT_BEU_URL, beu_available: true, thumbnail_url: null },
  { id: 'seed-f11', category: 'fasting', name: 'ተጋቢኖ', price: '320 ብር', beu_url: 'https://share.beudelivery.com/qoZY4znUn7ZfwaVE4PjB', beu_available: true, thumbnail_url: null },
  { id: 'seed-f12', category: 'fasting', name: 'ሩዝ በአትክልት', price: '320 ብር', beu_url: 'https://share.beudelivery.com/195x0JMUXLNUM2MZAVgv', beu_available: true, thumbnail_url: null },
  { id: 'seed-f13', category: 'fasting', name: 'ቲማቲም ለብለብ', price: '270 ብር', beu_url: 'https://share.beudelivery.com/BlWj0XoUQvYsgzayAnVa', beu_available: true, thumbnail_url: null },
  { id: 'seed-f14', category: 'fasting', name: 'ፓስታ በአትክልት', price: '320 ብር', beu_url: 'https://share.beudelivery.com/wrK5AvVUwV9i63m6AOYd', beu_available: true, thumbnail_url: null },
  { id: 'seed-f15', category: 'fasting', name: 'ሱፍ ፍትፍት', price: '380 ብር', beu_url: 'https://share.beudelivery.com/aqoVbG9UGJ7f5XjgAJ7D', beu_available: true, thumbnail_url: null },
]

/* Warm, popping restaurant palettes — dominant rich brown with amber, honey & terracotta (no green wash) */
const gradientPalettes: number[][][] = [
  [[248, 232, 208], [232, 184, 122], [192, 118, 56], [104, 56, 30], [38, 20, 12]],
  [[250, 229, 204], [228, 166, 108], [186, 98, 54], [98, 46, 26], [36, 17, 11]],
  [[246, 231, 208], [226, 176, 114], [178, 108, 52], [94, 52, 28], [34, 18, 11]],
  [[248, 232, 208], [232, 184, 122], [192, 118, 56], [104, 56, 30], [38, 20, 12]],
]
const blendGradientColor = (from: number[], to: number[], amount: number) =>
  `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)).join(' ')})`

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY)
    if (existing) return existing
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, created)
    return created
  } catch {
    return `v_${Date.now()}`
  }
}

function readBackupDeviceCookie(): string | null {
  try {
    const parts = document.cookie.split(';')
    for (const part of parts) {
      const [key, ...rest] = part.trim().split('=')
      if (key === DEVICE_BACKUP_COOKIE) {
        const val = decodeURIComponent(rest.join('=')).trim()
        if (/^[a-zA-Z0-9_-]{8,128}$/.test(val)) return val
      }
    }
  } catch {
    // Ignore cookie read errors
  }
  return null
}

function persistDeviceId(deviceId: string): void {
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(deviceId)) return
  try {
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId)
  } catch {
    // Ignore storage quota or private-mode errors
  }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${DEVICE_BACKUP_COOKIE}=${encodeURIComponent(deviceId)}; max-age=157680000; path=/; SameSite=Lax${secure}`
  } catch {
    // Ignore cookie write errors
  }
}

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return ''
  let existing: string | null = null
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)
    if (stored && /^[a-zA-Z0-9_-]{8,128}$/.test(stored)) {
      existing = stored
    }
  } catch {
    // Fallback to cookie below
  }

  if (!existing) {
    existing = readBackupDeviceCookie()
  }

  if (!existing) {
    const raw =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
    existing = `dev_${raw}`
  }

  persistDeviceId(existing)
  return existing
}

function formatNewsDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Addis_Ababa',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

async function purgeStaleImageCaches(): Promise<void> {
  if (typeof window === 'undefined') return

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      reg?.active?.postMessage({ type: 'PURGE_IMAGE_CACHE' })
      navigator.serviceWorker.controller?.postMessage({ type: 'PURGE_IMAGE_CACHE' })
    }
  } catch {
    // Ignore SW messaging failures
  }

  try {
    if ('caches' in window) {
      const keys = await window.caches.keys()
      const imageExtRe = /\.(png|jpe?g|webp|gif|svg|avif|ico)$/i
      await Promise.all(
        keys.map(async (cacheKey) => {
          const cache = await window.caches.open(cacheKey)
          const requests = await cache.keys()
          await Promise.all(
            requests.map((req) => {
              const pathname = new URL(req.url).pathname
              if (imageExtRe.test(pathname)) {
                return cache.delete(req)
              }
              return Promise.resolve(false)
            })
          )
        })
      )
    }
  } catch {
    // Ignore Cache API failures
  }
}

const floatingIcons = [
  { type: 'bowl', top: '2%', left: '5%', size: 32, duration: 16, delay: -2 },
  { type: 'chili', top: '4%', left: '22%', size: 26, duration: 19, delay: -7 },
  { type: 'leaf', top: '3%', left: '42%', size: 30, duration: 15, delay: -11 },
  { type: 'berele', top: '5%', left: '63%', size: 30, duration: 18, delay: -4 },
  { type: 'mesob', top: '3%', left: '84%', size: 36, duration: 21, delay: -9 },
  { type: 'utensils', top: '9%', left: '14%', size: 28, duration: 17, delay: -14 },
  { type: 'bowl', top: '11%', left: '34%', size: 32, duration: 20, delay: -3 },
  { type: 'chili', top: '10%', left: '54%', size: 24, duration: 15, delay: -12 },
  { type: 'leaf', top: '9%', left: '75%', size: 28, duration: 19, delay: -6 },
  { type: 'berele', top: '12%', left: '93%', size: 30, duration: 16, delay: -10 },
  { type: 'mesob', top: '16%', left: '6%', size: 36, duration: 22, delay: -5 },
  { type: 'utensils', top: '18%', left: '26%', size: 26, duration: 17, delay: -13 },
  { type: 'chili', top: '19%', left: '47%', size: 24, duration: 18, delay: -8 },
  { type: 'bowl', top: '17%', left: '68%', size: 32, duration: 16, delay: -1 },
  { type: 'leaf', top: '20%', left: '88%', size: 30, duration: 20, delay: -15 },
  { type: 'berele', top: '24%', left: '11%', size: 30, duration: 17, delay: -6 },
  { type: 'mesob', top: '26%', left: '32%', size: 36, duration: 21, delay: -11 },
  { type: 'utensils', top: '27%', left: '56%', size: 28, duration: 16, delay: -4 },
  { type: 'chili', top: '25%', left: '78%', size: 26, duration: 19, delay: -9 },
  { type: 'bowl', top: '29%', left: '94%', size: 32, duration: 15, delay: -12 },
  { type: 'leaf', top: '33%', left: '4%', size: 32, duration: 18, delay: -3 },
  { type: 'berele', top: '35%', left: '21%', size: 30, duration: 16, delay: -14 },
  { type: 'bowl', top: '36%', left: '43%', size: 30, duration: 20, delay: -7 },
  { type: 'mesob', top: '34%', left: '65%', size: 36, duration: 17, delay: -2 },
  { type: 'utensils', top: '37%', left: '85%', size: 30, duration: 19, delay: -10 },
  { type: 'chili', top: '42%', left: '12%', size: 26, duration: 15, delay: -5 },
  { type: 'leaf', top: '44%', left: '33%', size: 28, duration: 21, delay: -13 },
  { type: 'berele', top: '45%', left: '54%', size: 30, duration: 17, delay: -8 },
  { type: 'bowl', top: '43%', left: '75%', size: 34, duration: 18, delay: -1 },
  { type: 'mesob', top: '47%', left: '92%', size: 34, duration: 20, delay: -11 },
  { type: 'utensils', top: '51%', left: '7%', size: 28, duration: 16, delay: -6 },
  { type: 'chili', top: '53%', left: '27%', size: 26, duration: 19, delay: -15 },
  { type: 'leaf', top: '52%', left: '49%', size: 32, duration: 17, delay: -4 },
  { type: 'berele', top: '54%', left: '70%', size: 30, duration: 15, delay: -9 },
  { type: 'bowl', top: '56%', left: '89%', size: 30, duration: 18, delay: -3 },
  { type: 'mesob', top: '60%', left: '15%', size: 36, duration: 21, delay: -7 },
  { type: 'utensils', top: '62%', left: '36%', size: 28, duration: 16, delay: -12 },
  { type: 'chili', top: '63%', left: '58%', size: 24, duration: 19, delay: -2 },
  { type: 'leaf', top: '61%', left: '79%', size: 30, duration: 17, delay: -10 },
  { type: 'berele', top: '66%', left: '5%', size: 30, duration: 20, delay: -5 },
  { type: 'bowl', top: '69%', left: '24%', size: 32, duration: 15, delay: -13 },
  { type: 'mesob', top: '70%', left: '46%', size: 36, duration: 18, delay: -8 },
  { type: 'utensils', top: '68%', left: '67%', size: 26, duration: 21, delay: -1 },
  { type: 'chili', top: '72%', left: '87%', size: 28, duration: 16, delay: -14 },
  { type: 'leaf', top: '77%', left: '11%', size: 30, duration: 19, delay: -6 },
  { type: 'berele', top: '79%', left: '32%', size: 30, duration: 17, delay: -11 },
  { type: 'bowl', top: '80%', left: '53%', size: 32, duration: 20, delay: -4 },
  { type: 'mesob', top: '78%', left: '74%', size: 36, duration: 15, delay: -9 },
  { type: 'utensils', top: '82%', left: '93%', size: 28, duration: 18, delay: -3 },
  { type: 'chili', top: '87%', left: '6%', size: 26, duration: 17, delay: -12 },
  { type: 'leaf', top: '89%', left: '26%', size: 30, duration: 19, delay: -7 },
  { type: 'berele', top: '91%', left: '48%', size: 30, duration: 16, delay: -2 },
  { type: 'bowl', top: '88%', left: '69%', size: 32, duration: 21, delay: -15 },
  { type: 'mesob', top: '93%', left: '88%', size: 36, duration: 18, delay: -5 },
] as const

function FoodIcon({ type, size }: { type: (typeof floatingIcons)[number]['type']; size: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  switch (type) {
    case 'bowl':
      return (
        <svg {...props}>
          <path d="M4 12h16a8 8 0 0 1-16 0Z" />
          <path d="M8 8c0-1.5 1-2 1-3.5" />
          <path d="M12 8c0-1.5 1-2 1-3.5" />
          <path d="M16 8c0-1.5 1-2 1-3.5" />
        </svg>
      )
    case 'chili':
      return (
        <svg {...props}>
          <path d="M16 4c1.5 0 3 1 3 3-1 6-6 12-13 13-1.5 0-2.5-1-2-2.5 2-4.5 6.5-9 12-13.5Z" />
          <path d="M17 5c1-1.5 2.5-2 4-2" />
        </svg>
      )
    case 'berele':
      return (
        <svg {...props}>
          <path d="M8.5 3.5c0-.7 7-.7 7 0 0 .8-1.3 1.3-1.7 1.7v4c2.8 1.4 4.4 4 4.4 6.8 0 2.8-1.7 4.8-3.7 5h-5c-2-.2-3.7-2.2-3.7-5 0-2.8 1.6-5.4 4.4-6.8v-4c-.4-.4-1.7-.9-1.7-1.7Z" />
          <path d="M10.2 6.8h3.6" />
        </svg>
      )
    case 'leaf':
      return (
        <svg {...props}>
          <path d="M19 5c-6 0-12 4-13 12 8 1 13-5 13-12Z" />
          <path d="M6 17c3-3 7-6 12-10" />
        </svg>
      )
    case 'mesob':
      return (
        <svg {...props}>
          <circle cx="12" cy="4.2" r="1.5" />
          <path d="M10.7 5.4 5.5 11.5h13L13.3 5.4" />
          <path d="M4.5 11.5h15c0 1.4-.9 2.3-2 2.3H6.5c-1.1 0-2-.9-2-2.3Z" />
          <path d="M8.5 13.8 5 20.5h14l-3.5-6.7" />
          <path d="M8.5 9.6 10.2 8.3 12 9.6 13.8 8.3 15.5 9.6" />
        </svg>
      )
    case 'utensils':
      return (
        <svg {...props}>
          <path d="M7 3v7a2 2 0 0 0 4 0V3" />
          <path d="M9 3v18" />
          <path d="M16 3v18" />
          <path d="M16 3a3 3 0 0 1 3 3v4a2 2 0 0 1-3 1.7" />
        </svg>
      )
  }
}

/* Iconic Fork, Plate & Knife Placeholder */
function PlatePlaceholderIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Left Fork */}
      <path d="M20 26v21c0 5.5 3.6 9 8 9s8-3.5 8-9V26" />
      <path d="M28 26v68" />

      {/* Center Plate */}
      <circle cx="60" cy="60" r="24" />
      <circle cx="60" cy="60" r="15.5" strokeDasharray="3 4" strokeOpacity="0.65" />

      {/* Right Knife */}
      <path d="M95 26v68" />
      <path d="M95 26c6.5 2.5 9 11 9 22 0 7.5-3 12-9 14" />
    </svg>
  )
}

function PhoneIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="phone-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
    </svg>
  )
}

function LocationIcon() {
  return (
    <svg
      className="location-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}

function TouchPointerIcon() {
  return (
    <svg
      className="touch-pointer-icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 13V4.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12" />
      <path d="M14 10.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M17 11.5a1.5 1.5 0 0 1 3 0v3.5a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7l-2.6-4.1a1.5 1.5 0 0 1 2.3-1.9L8 13.5" />
    </svg>
  )
}

function GameControllerIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="controller-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="6" y1="11" x2="10" y2="11" />
      <line x1="8" y1="9" x2="8" y2="13" />
      <line x1="15" y1="12" x2="15.01" y2="12" />
      <line x1="18" y1="10" x2="18.01" y2="10" />
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
    </svg>
  )
}

export default function Page() {
  const [meatMenu, setMeatMenu] = useState<MenuItem[]>(fallbackMeatMenu)
  const [fastingMenu, setFastingMenu] = useState<MenuItem[]>(fallbackFastingMenu)
  const [newsPosts, setNewsPosts] = useState<NewsfeedPost[]>([])
  const [newsLoading, setNewsLoading] = useState(true)
  const [showPublicDownload, setShowPublicDownload] = useState(false)
  const [assetVersions, setAssetVersions] = useState<PublicAssetVersions | null>(null)
  const [inChewataRange, setInChewataRange] = useState(false)

  const [selected, setSelected] = useState<MenuItem | null>(null)
  const [hoveredDish, setHoveredDish] = useState<{ item: MenuItem; x: number; y: number } | null>(null)
  const [activeMenuTab, setActiveMenuTab] = useState<'meat' | 'fasting'>('meat')
  const [tabDirection, setTabDirection] = useState<'initial' | 'from-right' | 'from-left'>('initial')
  const [deliveryCheck, setDeliveryCheck] = useState<DeliveryCheckState>({ status: 'idle' })
  const [mobileNav, setMobileNav] = useState(false)
  const [orderMenuOpen, setOrderMenuOpen] = useState(false)
  const [logoDocked, setLogoDocked] = useState(false)
  const [heroLogoVisible, setHeroLogoVisible] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoEnded, setVideoEnded] = useState(false)
  const [videoRetryNonce, setVideoRetryNonce] = useState(0)
  const [isDraggingThumb, setIsDraggingThumb] = useState(false)
  const [isMobileVideo, setIsMobileVideo] = useState<boolean | null>(null)

  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [reviewerName, setReviewerName] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewStatus, setReviewStatus] = useState<string | null>(null)

  const [deviceId, setDeviceId] = useState<string>('')
  const [ownedReviewTokens, setOwnedReviewTokens] = useState<Record<string, string>>({})
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editText, setEditText] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null)

  const logoRef = useRef<HTMLImageElement | null>(null)
  const orderMenuRef = useRef<HTMLDivElement | null>(null)
  const frameLeftRef = useRef<HTMLDivElement | null>(null)
  const frameRightRef = useRef<HTMLDivElement | null>(null)
  const heroSectionRef = useRef<HTMLElement | null>(null)
  const heroVideoRef = useRef<HTMLVideoElement | null>(null)
  const heroWasOutRef = useRef(false)
  const visitLoggedRef = useRef(false)
  const liveSigRef = useRef<string>('')
  const liveInFlightRef = useRef(false)
  const dragStateRef = useRef<{ startY: number; startScrollY: number; maxThumbY: number; scrollableDistance: number } | null>(null)

  // Version every local public/ asset with its content hash so replaced files always bust old caches
  const assetSrc = useCallback(
    (path: string | null | undefined): string => {
      if (!path) return ''
      if (!path.startsWith('/')) return path
      const cleanPath = path.split('?')[0]
      const fileHash = assetVersions?.files?.[cleanPath] || assetVersions?.buildVersion
      if (!fileHash) return path
      return `${cleanPath}?v=${encodeURIComponent(fileHash)}`
    },
    [assetVersions]
  )

  const trackEvent = useCallback(
    (
      eventType: AnalyticsEventType,
      dishName?: string | null,
      category?: 'meat' | 'fasting' | 'general' | null
    ) => {
      if (typeof window === 'undefined') return
      const payload = JSON.stringify({
        event_type: eventType,
        dish_name: dishName ?? null,
        category: category ?? null,
        visitor_id: getOrCreateVisitorId(),
      })

      try {
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          const blob = new Blob([payload], { type: 'application/json' })
          if (navigator.sendBeacon('/api/analytics', blob)) return
        }
      } catch {
        // Fallback to fetch below
      }

      fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {})
    },
    []
  )

  const saveTokensToStorage = useCallback((nextTokens: Record<string, string>) => {
    setOwnedReviewTokens(nextTokens)
    try {
      window.localStorage.setItem(REVIEW_TOKENS_STORAGE_KEY, JSON.stringify(nextTokens))
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, [])

  const checkDeliveryRadius = useCallback((force = false) => {
    setDeliveryCheck((prev) => {
      if (!force && (prev.status === 'within' || prev.status === 'outside' || prev.status === 'checking')) {
        return prev
      }
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        return { status: 'unsupported' }
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const distanceKm = getDistanceKm(
            position.coords.latitude,
            position.coords.longitude,
            GUCHEL_COORDS.lat,
            GUCHEL_COORDS.lng
          )
          setInChewataRange(distanceKm * 1000 <= LOUNGE_RADIUS_METERS)
          if (distanceKm <= DELIVERY_RADIUS_KM) {
            setDeliveryCheck({ status: 'within', distanceKm })
          } else {
            setDeliveryCheck({ status: 'outside', distanceKm })
          }
        },
        () => {
          setDeliveryCheck({ status: 'denied' })
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      )
      return { status: 'checking' }
    })
  }, [])

  /* Check if visitor is within 10m of Guchel Ma'ed to unlock the ጨዋታዎች button */
  useEffect(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) return
    let cancelled = false

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return
        const distanceKm = getDistanceKm(
          position.coords.latitude,
          position.coords.longitude,
          GUCHEL_COORDS.lat,
          GUCHEL_COORDS.lng
        )
        setInChewataRange(distanceKm * 1000 <= LOUNGE_RADIUS_METERS)
      },
      () => {
        if (!cancelled) setInChewataRange(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    )

    return () => {
      cancelled = true
    }
  }, [])

  const handleSelectDish = (item: MenuItem) => {
    setHoveredDish(null)
    setOrderMenuOpen(false)
    setSelected(item)
    trackEvent('dish_click', item.name, item.category)
    checkDeliveryRadius(false)
  }

  const handleSwitchMenuTab = (nextTab: 'meat' | 'fasting') => {
    if (nextTab === activeMenuTab) return
    setHoveredDish(null)
    setTabDirection(nextTab === 'fasting' ? 'from-right' : 'from-left')
    setActiveMenuTab(nextTab)
  }

  const syncVisibleNodes = useCallback(() => {
    const viewportHeight = window.innerHeight
    const enterBottom = viewportHeight * 0.94

    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((node) => {
      const rect = node.getBoundingClientRect()
      if (rect.bottom < -12 || rect.top > viewportHeight + 12) {
        node.classList.remove('is-visible')
      } else if (rect.top <= enterBottom && rect.bottom >= 12) {
        node.classList.add('is-visible')
      }
    })

    document.querySelectorAll<HTMLElement>('[data-ratchet]').forEach((node) => {
      const rect = node.getBoundingClientRect()
      if (rect.bottom < -8 || rect.top > viewportHeight + 8) {
        node.classList.remove('is-ratcheted')
      } else if (rect.top <= enterBottom && rect.bottom >= 8) {
        node.classList.add('is-ratcheted')
      }
    })

    document.querySelectorAll<HTMLElement>('[data-intro-spin]').forEach((node) => {
      const rect = node.getBoundingClientRect()
      if (rect.bottom < -12 || rect.top > viewportHeight + 12) {
        node.classList.remove('is-spun')
      } else if (rect.top <= viewportHeight * 0.85 && rect.bottom >= 20) {
        node.classList.add('is-spun')
      }
    })
  }, [])

  /* Close top ይዘዙ dropdown on outside click or Escape */
  useEffect(() => {
    if (!orderMenuOpen) return
    const handleOutside = (event: MouseEvent) => {
      if (orderMenuRef.current && !orderMenuRef.current.contains(event.target as Node)) {
        setOrderMenuOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOrderMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [orderMenuOpen])

  /* Register updated Service Worker and promote new versions immediately */
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {})
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' })
        }
      })
      .catch(() => {})
  }, [])

  /* Record site visit once per page load */
  useEffect(() => {
    if (visitLoggedRef.current) return
    visitLoggedRef.current = true
    trackEvent('visit', null, 'general')
  }, [trackEvent])

  /* Live sync helper: fetches Menu, Newsfeed, Reviews, Settings & Asset versions in one call */
  const syncLiveData = useCallback(async (activeDeviceId: string, forceFull = false) => {
    if (liveInFlightRef.current) return
    liveInFlightRef.current = true
    try {
      const params = new URLSearchParams()
      if (!forceFull && liveSigRef.current) {
        params.set('sig', liveSigRef.current)
      }
      const qs = params.toString()
      const res = await fetch(`/api/live${qs ? `?${qs}` : ''}`, {
        cache: 'no-store',
        credentials: 'include',
        headers: activeDeviceId ? { 'x-guchel-device-id': activeDeviceId } : undefined,
      })
      if (!res.ok) return
      const data = await res.json().catch(() => null)
      if (!data) return

      if (typeof data.device_id === 'string' && data.device_id) {
        persistDeviceId(data.device_id)
        setDeviceId(data.device_id)
      }

      if (typeof data.signature === 'string' && data.signature) {
        liveSigRef.current = data.signature
      }

      if (data.unchanged) return

      if (data.menu && Array.isArray(data.menu.items) && data.menu.items.length > 0) {
        const nextMeat: MenuItem[] = Array.isArray(data.menu.meat) ? data.menu.meat : []
        const nextFasting: MenuItem[] = Array.isArray(data.menu.fasting) ? data.menu.fasting : []
        setMeatMenu(nextMeat)
        setFastingMenu(nextFasting)

        // Keep open dish modal synced if price, photo, or BEU flag changed live
        setSelected((prev) => {
          if (!prev) return null
          const updated = (data.menu.items as MenuItem[]).find((item) => item.id === prev.id)
          return updated ?? prev
        })
      }

      if (Array.isArray(data.posts)) {
        setNewsPosts(data.posts)
      }
      setNewsLoading(false)

      if (Array.isArray(data.reviews)) {
        setReviews(data.reviews)
      }

      if (data.settings && typeof data.settings.show_public_download === 'boolean') {
        setShowPublicDownload(data.settings.show_public_download)
      }

      if (data.assets && typeof data.assets.buildVersion === 'string') {
        const nextAssets: PublicAssetVersions = {
          buildVersion: data.assets.buildVersion,
          files:
            data.assets.files && typeof data.assets.files === 'object'
              ? (data.assets.files as Record<string, string>)
              : {},
        }
        setAssetVersions(nextAssets)

        try {
          const prevBuild = window.localStorage.getItem(ASSET_BUILD_STORAGE_KEY)
          if (prevBuild && prevBuild !== nextAssets.buildVersion) {
            purgeStaleImageCaches().catch(() => {})
          }
          window.localStorage.setItem(ASSET_BUILD_STORAGE_KEY, nextAssets.buildVersion)
          window.localStorage.setItem(ASSET_FILES_STORAGE_KEY, JSON.stringify(nextAssets))
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      setNewsLoading(false)
    } finally {
      liveInFlightRef.current = false
    }
  }, [])

  /* Initialize device ID, cached asset versions, and active live-sync loop */
  useEffect(() => {
    const activeDeviceId = getOrCreateDeviceId()
    setDeviceId(activeDeviceId)

    try {
      const rawTokens = window.localStorage.getItem(REVIEW_TOKENS_STORAGE_KEY)
      if (rawTokens) {
        const parsed = JSON.parse(rawTokens)
        if (parsed && typeof parsed === 'object') {
          setOwnedReviewTokens(parsed as Record<string, string>)
        }
      }
    } catch {
      // Ignore malformed token storage
    }

    try {
      const rawAssets = window.localStorage.getItem(ASSET_FILES_STORAGE_KEY)
      if (rawAssets) {
        const parsed = JSON.parse(rawAssets)
        if (parsed && typeof parsed.buildVersion === 'string' && parsed.files) {
          setAssetVersions(parsed as PublicAssetVersions)
        }
      }
    } catch {
      // Ignore malformed asset cache
    }

    syncLiveData(activeDeviceId, true)

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        syncLiveData(activeDeviceId, false)
      }
    }, LIVE_SYNC_INTERVAL_MS)

    const handleWakeSync = () => {
      if (!document.hidden) {
        syncLiveData(activeDeviceId, false)
      }
    }

    document.addEventListener('visibilitychange', handleWakeSync)
    window.addEventListener('focus', handleWakeSync)
    window.addEventListener('online', handleWakeSync)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleWakeSync)
      window.removeEventListener('focus', handleWakeSync)
      window.removeEventListener('online', handleWakeSync)
    }
  }, [syncLiveData])

  /* Detect desktop vs mobile video cleanly */
  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 800px)')
    const syncVideoSource = () => setIsMobileVideo(mediaQuery.matches)
    syncVideoSource()
    mediaQuery.addEventListener('change', syncVideoSource)
    return () => mediaQuery.removeEventListener('change', syncVideoSource)
  }, [])

  const heroBaseVideoPath =
    isMobileVideo === null ? null : isMobileVideo ? '/Intmob.mp4' : '/Int.mp4'
  const heroVideoVersion = heroBaseVideoPath
    ? assetVersions?.files?.[heroBaseVideoPath] || assetVersions?.buildVersion || ''
    : ''
  const heroVideoSrc = heroBaseVideoPath
    ? `${heroBaseVideoPath}${
        heroVideoVersion
          ? `?v=${encodeURIComponent(heroVideoVersion)}${videoRetryNonce ? `&r=${videoRetryNonce}` : ''}`
          : videoRetryNonce
            ? `?r=${videoRetryNonce}`
            : ''
      }`
    : null

  /* Chrome-hardened Hero Video loader & autoplay recovery */
  useEffect(() => {
    const video = heroVideoRef.current
    if (!video || !heroVideoSrc) return

    let unlocked = false
    setVideoEnded(false)

    video.defaultMuted = true
    video.muted = true
    video.playsInline = true
    video.setAttribute('muted', '')
    video.setAttribute('playsinline', '')
    video.setAttribute('webkit-playsinline', '')

    if (video.readyState >= 2) {
      setVideoReady(true)
    } else {
      setVideoReady(false)
      try {
        video.load()
      } catch {
        // Ignore load interruption
      }
    }

    const attemptPlay = () => {
      video.defaultMuted = true
      video.muted = true
      video.playsInline = true
      return video.play()
    }

    const onFirstInteraction = () => {
      if (unlocked) return
      unlocked = true
      attemptPlay().catch(() => {})
      window.removeEventListener('pointerdown', onFirstInteraction)
      window.removeEventListener('touchstart', onFirstInteraction)
      window.removeEventListener('keydown', onFirstInteraction)
    }

    attemptPlay().catch(() => {
      window.addEventListener('pointerdown', onFirstInteraction, { passive: true })
      window.addEventListener('touchstart', onFirstInteraction, { passive: true })
      window.addEventListener('keydown', onFirstInteraction, { passive: true })
    })

    const stallCheckTimer = window.setTimeout(() => {
      if (video.readyState < 2 && videoRetryNonce < 2) {
        setVideoRetryNonce((n) => n + 1)
      } else if (video.readyState >= 2) {
        setVideoReady(true)
        attemptPlay().catch(() => {})
      }
    }, 3500)

    return () => {
      window.clearTimeout(stallCheckTimer)
      window.removeEventListener('pointerdown', onFirstInteraction)
      window.removeEventListener('touchstart', onFirstInteraction)
      window.removeEventListener('keydown', onFirstInteraction)
    }
  }, [heroVideoSrc, videoRetryNonce])

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      syncVisibleNodes()
    })
    const timer = window.setTimeout(syncVisibleNodes, 120)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [activeMenuTab, meatMenu, fastingMenu, newsPosts, reviews, syncVisibleNodes])

  useEffect(() => {
    let frame = 0
    let previousDocked = window.scrollY > 0

    const updateVisibility = () => {
      syncVisibleNodes()

      if (heroSectionRef.current && heroVideoRef.current) {
        const heroRect = heroSectionRef.current.getBoundingClientRect()
        if (heroRect.bottom <= 0) {
          if (!heroWasOutRef.current) {
            heroWasOutRef.current = true
            heroVideoRef.current.pause()
            heroVideoRef.current.currentTime = 0
            setVideoEnded(false)
            setHeroLogoVisible(false)
          }
        } else if (heroWasOutRef.current && heroRect.bottom > 40) {
          heroWasOutRef.current = false
          heroVideoRef.current.muted = true
          heroVideoRef.current.currentTime = 0
          setVideoEnded(false)
          heroVideoRef.current.play().catch(() => {})
        }
      }
    }

    const updatePageMotion = () => {
      const docked = window.scrollY > 0
      if (logoRef.current) {
        logoRef.current.classList.toggle('logo-docked', docked)
      }
      if (docked !== previousDocked) {
        previousDocked = docked
        setLogoDocked(docked)
        if (!docked) {
          setMobileNav(false)
          setOrderMenuOpen(false)
        }
      }

      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const docHeight = document.documentElement.scrollHeight
        const viewportHeight = window.innerHeight
        const scrollableDistance = Math.max(0, docHeight - viewportHeight)
        const progress = scrollableDistance > 0 ? window.scrollY / scrollableDistance : 0
        const boundedProgress = Math.min(1, Math.max(0, progress))
        const rootStyle = document.documentElement.style

        rootStyle.setProperty('--gradient-position', `${boundedProgress * 100}%`)
        rootStyle.setProperty('--icons-parallax', `${-boundedProgress * 130}vh`)

        const frameOffset = -(boundedProgress * viewportHeight * 1.45)
        const frameTransform = `translate3d(0, ${frameOffset.toFixed(1)}px, 0)`
        if (frameLeftRef.current) frameLeftRef.current.style.transform = frameTransform
        if (frameRightRef.current) frameRightRef.current.style.transform = frameTransform

        const trackHeight = Math.max(100, viewportHeight - 28)
        const thumbHeight = Math.max(56, Math.min(156, (viewportHeight / Math.max(docHeight, 1)) * trackHeight))
        const maxThumbY = Math.max(0, trackHeight - thumbHeight)
        rootStyle.setProperty('--thumb-height', `${thumbHeight}px`)
        rootStyle.setProperty('--thumb-y', `${boundedProgress * maxThumbY}px`)

        const paletteProgress = boundedProgress * (gradientPalettes.length - 1)
        const paletteIndex = Math.min(Math.floor(paletteProgress), gradientPalettes.length - 2)
        const paletteBlend = paletteProgress - paletteIndex
        gradientPalettes[paletteIndex].forEach((color, index) => {
          rootStyle.setProperty(`--gradient-stop-${index}`, blendGradientColor(color, gradientPalettes[paletteIndex + 1][index], paletteBlend))
        })

        updateVisibility()
      })
    }

    updatePageMotion()
    const t1 = window.setTimeout(updateVisibility, 120)
    const t2 = window.setTimeout(updateVisibility, 450)
    window.addEventListener('scroll', updatePageMotion, { passive: true })
    window.addEventListener('resize', updatePageMotion)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.removeEventListener('scroll', updatePageMotion)
      window.removeEventListener('resize', updatePageMotion)
    }
  }, [syncVisibleNodes])

  const handleReviewSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!reviewerName.trim() || !reviewText.trim() || submittingReview) return
    setSubmittingReview(true)
    setReviewStatus(null)
    try {
      const currentDeviceId = deviceId || getOrCreateDeviceId()
      const res = await fetch('/api/reviews', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(currentDeviceId ? { 'x-guchel-device-id': currentDeviceId } : {}),
        },
        body: JSON.stringify({
          name: reviewerName,
          review: reviewText,
          device_id: currentDeviceId,
        }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data) {
        if (Array.isArray(data.reviews)) setReviews(data.reviews)
        const syncedDeviceId = data.device_id || data.created?.device_id || currentDeviceId
        if (syncedDeviceId) {
          persistDeviceId(syncedDeviceId)
          setDeviceId(syncedDeviceId)
        }
        if (data.created?.id && data.created?.token) {
          saveTokensToStorage({
            ...ownedReviewTokens,
            [data.created.id]: data.created.token,
          })
        }
        liveSigRef.current = ''
        setReviewerName('')
        setReviewText('')
        setReviewStatus('አስተያየትዎ ተልኳል — እናመሰግናለን!')
      } else {
        setReviewStatus(data?.error || `አስተያየቱን መላክ አልተቻለም (${res.status})።`)
      }
    } catch {
      setReviewStatus('አስተያየቱን መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።')
    } finally {
      setSubmittingReview(false)
    }
  }

  const startEditingReview = (item: ReviewItem) => {
    setConfirmDeleteId(null)
    setEditingReviewId(item.id)
    setEditName(item.name)
    setEditText(item.review)
    setReviewStatus(null)
  }

  const cancelEditingReview = () => {
    setEditingReviewId(null)
    setEditName('')
    setEditText('')
  }

  const handleSaveEdit = async (event: React.FormEvent, id: string) => {
    event.preventDefault()
    if (!editName.trim() || !editText.trim() || busyReviewId) return
    const currentDeviceId = deviceId || getOrCreateDeviceId()
    const token = ownedReviewTokens[id]
    setBusyReviewId(id)
    setReviewStatus(null)
    try {
      const res = await fetch('/api/reviews', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(currentDeviceId ? { 'x-guchel-device-id': currentDeviceId } : {}),
        },
        body: JSON.stringify({
          id,
          token,
          device_id: currentDeviceId,
          name: editName,
          review: editText,
        }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data) {
        if (Array.isArray(data.reviews)) setReviews(data.reviews)
        if (typeof data.device_id === 'string' && data.device_id) {
          persistDeviceId(data.device_id)
          setDeviceId(data.device_id)
        }
        liveSigRef.current = ''
        cancelEditingReview()
        setReviewStatus('አስተያየትዎ ተስተካክሏል!')
      } else {
        setReviewStatus(data?.error || `አስተያየቱን ማስተካከል አልተቻለም (${res.status})።`)
      }
    } catch {
      setReviewStatus('አስተያየቱን ማስተካከል አልተቻለም። እባክዎ እንደገና ይሞክሩ።')
    } finally {
      setBusyReviewId(null)
    }
  }

  const handleDeleteReview = async (id: string) => {
    if (busyReviewId) return
    const currentDeviceId = deviceId || getOrCreateDeviceId()
    const token = ownedReviewTokens[id]
    setBusyReviewId(id)
    setReviewStatus(null)
    try {
      const res = await fetch('/api/reviews', {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(currentDeviceId ? { 'x-guchel-device-id': currentDeviceId } : {}),
        },
        body: JSON.stringify({ id, token, device_id: currentDeviceId }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data) {
        if (Array.isArray(data.reviews)) setReviews(data.reviews)
        if (ownedReviewTokens[id]) {
          const nextTokens = { ...ownedReviewTokens }
          delete nextTokens[id]
          saveTokensToStorage(nextTokens)
        }
        liveSigRef.current = ''
        setConfirmDeleteId(null)
        if (editingReviewId === id) cancelEditingReview()
        setReviewStatus('አስተያየትዎ ተሰርዟል።')
      } else {
        setReviewStatus(data?.error || `አስተያየቱን መሰረዝ አልተቻለም (${res.status})።`)
      }
    } catch {
      setReviewStatus('አስተያየቱን መሰረዝ አልተቻለም። እባክዎ እንደገና ይሞክሩ።')
    } finally {
      setBusyReviewId(null)
    }
  }

  const updateHoverPosition = (item: MenuItem, clientX: number, clientY: number) => {
    const previewSize = item.thumbnail_url ? 176 : 148
    const offset = 22
    const x =
      clientX + offset + previewSize > window.innerWidth - 36
        ? Math.max(24, clientX - previewSize - offset)
        : clientX + offset
    const y = Math.min(
      Math.max(20, clientY - previewSize / 2),
      window.innerHeight - previewSize - 20
    )
    setHoveredDish({ item, x, y })
  }

  const handleThumbPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const docHeight = document.documentElement.scrollHeight
    const viewportHeight = window.innerHeight
    const scrollableDistance = Math.max(0, docHeight - viewportHeight)
    const trackHeight = Math.max(100, viewportHeight - 28)
    const thumbHeight = Math.max(56, Math.min(156, (viewportHeight / Math.max(docHeight, 1)) * trackHeight))
    const maxThumbY = Math.max(1, trackHeight - thumbHeight)

    dragStateRef.current = {
      startY: event.clientY,
      startScrollY: window.scrollY,
      maxThumbY,
      scrollableDistance,
    }
    setIsDraggingThumb(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleThumbPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current
    if (!drag) return
    const deltaY = event.clientY - drag.startY
    const targetScroll = drag.startScrollY + (deltaY / drag.maxThumbY) * drag.scrollableDistance
    window.scrollTo({ top: Math.max(0, Math.min(drag.scrollableDistance, targetScroll)), behavior: 'instant' as ScrollBehavior })
  }

  const handleThumbPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null
      setIsDraggingThumb(false)
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    }
  }

  const handleTrackClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
    const scrollableDistance = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    window.scrollTo({ top: ratio * scrollableDistance, behavior: 'smooth' })
  }

  const renderItems = (items: MenuItem[], offset = 0) =>
    items.map((item, index) => (
      <button
        className={`dish-row${item.price ? ' has-price' : ''}`}
        data-ratchet
        key={item.id || `${item.name}-${index}`}
        onClick={() => handleSelectDish(item)}
        onMouseEnter={(event) => updateHoverPosition(item, event.clientX, event.clientY)}
        onMouseMove={(event) => updateHoverPosition(item, event.clientX, event.clientY)}
        onMouseLeave={() => setHoveredDish(null)}
      >
        <span
          className={`dish-row-placeholder${item.thumbnail_url ? ' has-photo' : ''}`}
          aria-hidden="true"
        >
          {item.thumbnail_url ? (
            <img
              className="dish-row-thumb-img"
              src={assetSrc(item.thumbnail_url)}
              alt=""
              loading="lazy"
            />
          ) : (
            <PlatePlaceholderIcon className="dish-placeholder-svg" />
          )}
        </span>
        <span className="dish-name">{item.name}</span>
        <i aria-hidden="true" />
        {item.price && <span className="dish-price">{item.price}</span>}
        <span className="dish-arrow">↗</span>
        <span className="sr-only">የ{item.name} ምግብን ለማዘዝ ይምረጡ</span>
        <span className="dish-index">{String(index + offset + 1).padStart(2, '0')}</span>
      </button>
    ))

  const tabAnimationClass =
    tabDirection === 'from-right'
      ? ' tab-slide-from-right'
      : tabDirection === 'from-left'
        ? ' tab-slide-from-left'
        : ''

  const selectedBeuAvailable = selected ? selected.beu_available !== false : true

  return (
    <main>
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="floating-food-icons" aria-hidden="true">
        <div className="floating-food-icons-layer">
          {floatingIcons.map((icon, i) => (
            <span
              className="floating-food-icon"
              key={i}
              style={{
                top: icon.top,
                left: icon.left,
                animationDuration: `${icon.duration}s`,
                animationDelay: `${icon.delay}s`,
              }}
            >
              <FoodIcon type={icon.type} size={icon.size} />
            </span>
          ))}
        </div>
      </div>
      <div className="site-frame site-frame-left" aria-hidden="true">
        <div ref={frameLeftRef} className="site-frame-inner" />
      </div>
      <div className="site-frame site-frame-right" aria-hidden="true">
        <div ref={frameRightRef} className="site-frame-inner" />
      </div>
      <div className="site-frame-mobile site-frame-top" aria-hidden="true" />
      <div className="site-frame-mobile site-frame-bottom" aria-hidden="true" />
      <div className="site-vignette" aria-hidden="true" />
      <div className="custom-scroll-track" aria-hidden="true" onClick={handleTrackClick}>
        <div
          className={`custom-scroll-thumb${isDraggingThumb ? ' is-dragging' : ''}`}
          onPointerDown={handleThumbPointerDown}
          onPointerMove={handleThumbPointerMove}
          onPointerUp={handleThumbPointerUp}
          onPointerCancel={handleThumbPointerUp}
        />
      </div>

      <header className={`site-header${logoDocked ? ' is-scrolled' : ''}`}>
        <div className="header-brand-space" aria-hidden="true" />
        <button
          className="menu-toggle"
          aria-label={mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'}
          aria-expanded={mobileNav && logoDocked}
          aria-controls="site-navigation"
          onClick={() => {
            setMobileNav((prev) => !prev)
            setOrderMenuOpen(false)
          }}
        >
          {mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'}
        </button>
        <nav id="site-navigation" className={mobileNav && logoDocked ? 'nav-open' : ''}>
          <a
            href="#story"
            onClick={() => {
              setMobileNav(false)
              setOrderMenuOpen(false)
            }}
          >
            ስለ እኛ
          </a>
          <a
            href="#reviews"
            onClick={() => {
              setMobileNav(false)
              setOrderMenuOpen(false)
            }}
          >
            አስተያየቶች
          </a>
          <a
            href="#contact"
            onClick={() => {
              setMobileNav(false)
              setOrderMenuOpen(false)
            }}
          >
            አድራሻ
          </a>

          <PwaInstallButton
            variant="public"
            visible={showPublicDownload && logoDocked}
            showSubtitle={false}
            className="is-header"
          />

          <div className="nav-order-wrap" ref={orderMenuRef}>
            <button
              type="button"
              className={`nav-order${orderMenuOpen ? ' is-open' : ''}`}
              aria-expanded={orderMenuOpen}
              aria-haspopup="menu"
              onClick={() => setOrderMenuOpen((prev) => !prev)}
            >
              <span>ይዘዙ</span>
              <span className="nav-order-caret" aria-hidden="true">
                ▾
              </span>
            </button>

            {orderMenuOpen && (
              <div className="nav-order-dropdown" role="menu" aria-label="የማዘዣ አማራጮች">
                <a
                  role="menuitem"
                  className="nav-order-option is-call"
                  href="tel:0965080879"
                  onClick={() => {
                    trackEvent('order_call', null, 'general')
                    setOrderMenuOpen(false)
                    setMobileNav(false)
                  }}
                >
                  <PhoneIcon size={15} />
                  <span>Free Delivery</span>
                </a>
                <a
                  role="menuitem"
                  className="nav-order-option is-beu"
                  href={DEFAULT_BEU_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    trackEvent('order_beu', null, 'general')
                    setOrderMenuOpen(false)
                    setMobileNav(false)
                  }}
                >
                  <span>BEU Delivery ↗</span>
                </a>
              </div>
            )}
          </div>
        </nav>
      </header>

      <img
        ref={logoRef}
        className={`hero-logo${logoDocked ? ' logo-docked' : ''}`}
        src={assetSrc('/Mlog.png')}
        alt="ጉቸል ማዕድ"
        onAnimationEnd={() => setHeroLogoVisible(true)}
      />

      <section ref={heroSectionRef} className="hero" id="home" aria-label="ጉቸል ማዕድ እንኳን ደህና መጡ">
        {heroVideoSrc && (
          <video
            key={heroVideoSrc}
            ref={heroVideoRef}
            className={`hero-video${videoReady ? ' video-ready' : ''}${heroLogoVisible ? ' video-dimmed' : ''}${videoEnded ? ' video-ended' : ''}`}
            src={heroVideoSrc}
            autoPlay
            muted
            playsInline
            preload="auto"
            disableRemotePlayback
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            onEnded={() => setVideoEnded(true)}
            onError={() => {
              if (videoRetryNonce < 2) {
                setVideoRetryNonce((n) => n + 1)
              }
            }}
          />
        )}
        <div className={`hero-shade${heroLogoVisible || videoEnded ? ' is-dimmed' : ''}`} />

        {showPublicDownload && (
          <div className="hero-download-top">
            <PwaInstallButton
              variant="public"
              visible={showPublicDownload}
              className="is-hero-top"
            />
          </div>
        )}

        <span className="eyebrow hero-eyebrow">ምግብ፣ ባህል፣ ቤት</span>
        <div className="hero-copy">
          <p>በትጋት የተሰራ፣ በፍቅር የቀረበ</p>
          <div className="hero-quicklinks">
            <a className="hero-review-btn" href="#reviews">
              አስተያየት ይስጡ
            </a>
            {inChewataRange && (
              <a className="hero-chewata-btn" href="/chewata">
                <GameControllerIcon size={18} />
                <span>ጨዋታዎች</span>
              </a>
            )}
          </div>
        </div>
        <div className="hero-meta">
          <span>ADDIS ABABA · ETHIOPIA</span>
          <span>01 — 03</span>
        </div>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-intro">
          <div className="section-intro-left">
            <div className="section-intro-copy reveal" data-reveal>
              <h1>የቤት ጣዕም</h1>
              <p className="section-intro-tagline">Made With Mom!</p>
            </div>
            <div className="section-intro-art" data-intro-spin>
              <img
                src={assetSrc('/made.png')}
                alt="Made With Mom!"
                loading="eager"
                decoding="async"
              />
            </div>
          </div>

          <aside className="newsfeed-panel reveal" data-reveal aria-label="ምን አዲስ?">
            <div className="newsfeed-header">
              <h2>ምን አዲስ?</h2>
            </div>

            {newsLoading ? (
              <p className="newsfeed-empty">ዜናዎችን በመጫን ላይ...</p>
            ) : newsPosts.length === 0 ? (
              <p className="newsfeed-empty">
                አዳዲስ መረጃዎች፣ ልዩ የእለቱ ምግቦች እና ማስታወቂያዎች እዚህ ይታያሉ።
              </p>
            ) : (
              <div className="newsfeed-list">
                {newsPosts.map((post) => (
                  <article className="newsfeed-card" key={post.id}>
                    {post.image_url && (
                      <img
                        className="newsfeed-card-img"
                        src={assetSrc(post.image_url)}
                        alt={post.title || 'ምን አዲስ?'}
                        loading="lazy"
                      />
                    )}
                    <div className="newsfeed-card-body">
                      {post.title && <h3>{post.title}</h3>}
                      {post.body && <p>{post.body}</p>}
                      <div className="newsfeed-card-meta">
                        <span>ጉቸል ማዕድ</span>
                        <time dateTime={post.created_at}>{formatNewsDate(post.created_at)}</time>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </aside>
        </div>

        <div className="menu-tabs-bar" role="tablist" aria-label="የምግብ ምድቦች">
          <button
            type="button"
            role="tab"
            aria-selected={activeMenuTab === 'meat'}
            className={`menu-tab-btn${activeMenuTab === 'meat' ? ' is-active' : ''}`}
            onClick={() => handleSwitchMenuTab('meat')}
          >
            <span>የፍስክ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMenuTab === 'fasting'}
            className={`menu-tab-btn${activeMenuTab === 'fasting' ? ' is-active' : ''}`}
            onClick={() => handleSwitchMenuTab('fasting')}
          >
            <span>የጾም</span>
          </button>
        </div>

        <div className="menu-tab-stage">
          {activeMenuTab === 'meat' ? (
            <div key="tab-meat" className={`menu-category meat-category${tabAnimationClass}`} role="tabpanel">
              <div className="category-heading reveal" data-reveal>
                <span className="category-number">01 / 02</span>
                <div>
                  <span className="eyebrow dark-eyebrow">የባህል ማዕድ</span>
                  <h2>የፍስክ</h2>
                </div>
                <p>የተመረጡ የስጋ ምግቦች</p>
              </div>
              <div className="menu-layout">
                <div className="food-stack" aria-label="የፍስክ ምግቦች ፎቶዎች">
                  {meatImages.map((src, i) => (
                    <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}>
                      <img src={assetSrc(src)} alt={`የፍስክ ምግብ ${i + 1}`} loading="lazy" />
                      <span>ጉቸል ማዕድ · {String(i + 1).padStart(2, '0')}</span>
                    </div>
                  ))}
                </div>
                <div className="menu-list">
                  <div className="menu-list-hint">
                    <TouchPointerIcon />
                    <span>ለማዘዝ ይጫኑ</span>
                  </div>
                  {renderItems(meatMenu, 0)}
                </div>
              </div>
            </div>
          ) : (
            <div key="tab-fasting" className={`menu-category fasting-category${tabAnimationClass}`} role="tabpanel">
              <div className="category-heading reveal" data-reveal>
                <span className="category-number">02 / 02</span>
                <div>
                  <span className="eyebrow dark-eyebrow">በእፅዋት የተሞላ</span>
                  <h2>የጾም</h2>
                </div>
                <p>ቀለምና ጣዕም በአንድ ማዕድ</p>
              </div>
              <div className="menu-layout">
                <div className="food-stack fasting-stack" aria-label="የጾም ምግቦች ፎቶዎች">
                  {fastingImages.map((src, i) => (
                    <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}>
                      <img src={assetSrc(src)} alt={`የጾም ምግብ ${i + 1}`} loading="lazy" />
                      <span>ጉቸል ማዕድ · {String(i + 5).padStart(2, '0')}</span>
                    </div>
                  ))}
                </div>
                <div className="menu-list">
                  <div className="menu-list-hint">
                    <TouchPointerIcon />
                    <span>ለማዘዝ ይጫኑ</span>
                  </div>
                  {renderItems(fastingMenu, 0)}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="menu-cta">
          <span>የሚወዱትን ይምረጡ</span>
          <a
            href={DEFAULT_BEU_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackEvent('order_beu', null, 'general')}
          >
            BEU Delivery ↗
          </a>
        </div>
      </section>

      <section className="story-section" id="story">
        <div className="story-image reveal" data-reveal>
          <img src={assetSrc('/Fisk 2.png')} alt="በጋራ የሚቀርብ የኢትዮጵያ ምግብ" loading="lazy" />
          <span>ከእኛ ጓዳ ወደ እርስዎ ማዕድ</span>
        </div>
        <div className="story-copy reveal" data-reveal>
          <span className="eyebrow">የጉቸል ታሪክ</span>
          <h2>
            ታታሪ እጆች።
            <br />
            <em>ሙሉ ልብ።</em>
          </h2>
          <p>
            በባህላችን «ጉቸል» ማለት ታታሪ፣ ብርቱ እና ለሥራው የማይታክት ማለት ነው። ይህ ስም የተወለደው ሌሊቱን ሙሉ ሳይሰለቹ፣ ቀኑን ሙሉ
            ሳይደክሙ፣ ለቤተሰብና ለእንግዳ ምርጡን ለማቅረብ ከሚተጉ እናቶችና አባቶች መንፈስ ነው። እውነተኛ የኢትዮጵያ ምግብ ትዕግሥትን፣ ብርታትን እና
            ሙሉ ልብን ይጠይቃል።
          </p>
          <p>
            በጉቸል ማዕድ ጓዳ ውስጥ እያንዳንዱ ምግብ የትጋት ውጤት ነው። ቅመማ ቅመሙ በጥንቃቄ ይዘጋጃል፤ ሽንኩርቱ እስኪበስልና ጣዕሙን እስኪሰጥ ድረስ
            በእርጋታ ይቁላላል። እንጀራችንም ሆነ ወጣችን «እንግዳዬ ምርጡን ይብላ» በሚል የጉቸልነት መንፈስ ይሰናዳል።
          </p>
          <p>
            ከመጀመሪያው ሰላምታ እስከ መጨረሻው የቡና ሥነ-ሥርዓት ድረስ፣ እያንዳንዱ እንግዳ ክብርና ፍቅር እንዲሰማው ሳንታክት እንተጋለን።
          </p>
          <strong>ጉቸል ማዕድ — በትጋት የተሰራ፣ በፍቅር የቀረበ!</strong>
        </div>
      </section>

      <section className="reviews-section" id="reviews">
        <div className="reviews-header reveal" data-reveal>
          <span className="eyebrow">የእንግዶቻችን ድምፅ</span>
          <h2>
            አስተያየት ይስጡ።
            <br />
            <em>ጣዕሙን ያጋሩ።</em>
          </h2>
        </div>
        <div className="reviews-layout">
          <form className="review-form reveal" data-reveal onSubmit={handleReviewSubmit}>
            <label>
              <span>ስምዎ / Your Name</span>
              <input
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="ስምዎን ያስገቡ..."
                required
                maxLength={60}
              />
            </label>
            <label>
              <span>አስተያየትዎ / Your Review</span>
              <textarea
                rows={4}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="ስለ ምግባችን እና አገልግሎታችን ያሎትን አስተያየት ይጻፉ..."
                required
                maxLength={500}
              />
            </label>
            <button type="submit" disabled={submittingReview}>
              {submittingReview ? 'በመላክ ላይ...' : 'አስተያየት ይላኩ ↗'}
            </button>
            {reviewStatus && <p className="review-status">{reviewStatus}</p>}
          </form>

          <div className="reviews-list reveal" data-reveal>
            {reviews.length === 0 ? (
              <p className="reviews-empty">የመጀመሪያውን አስተያየት ይጻፉ — ሃሳብዎን መስማት እንወዳለን!</p>
            ) : (
              reviews.map((item) => {
                const isOwner = Boolean(item.can_edit || ownedReviewTokens[item.id])
                const isEditing = editingReviewId === item.id
                const isConfirmingDelete = confirmDeleteId === item.id
                const isBusy = busyReviewId === item.id

                return (
                  <article className="review-card" key={item.id}>
                    {isEditing ? (
                      <form className="review-edit-form" onSubmit={(e) => handleSaveEdit(e, item.id)}>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="ስምዎ..."
                          required
                          maxLength={60}
                          disabled={isBusy}
                        />
                        <textarea
                          rows={3}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          placeholder="አስተያየትዎ..."
                          required
                          maxLength={500}
                          disabled={isBusy}
                        />
                        <div className="review-edit-actions">
                          <button type="submit" className="review-action-btn is-primary" disabled={isBusy}>
                            {isBusy ? 'በማስቀመጥ ላይ...' : 'አስቀምጥ'}
                          </button>
                          <button type="button" className="review-action-btn" onClick={cancelEditingReview} disabled={isBusy}>
                            ተው
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="review-body">“{item.review}”</p>
                        <div className="review-meta">
                          <div className="review-meta-author">
                            <strong>{item.name}</strong>
                            <span>#{String(item.index).padStart(2, '0')}</span>
                          </div>

                          {isOwner && (
                            <div className="review-actions">
                              {isConfirmingDelete ? (
                                <>
                                  <span className="review-delete-prompt">ይሰረዝ?</span>
                                  <button
                                    type="button"
                                    className="review-action-btn is-danger"
                                    onClick={() => handleDeleteReview(item.id)}
                                    disabled={isBusy}
                                  >
                                    {isBusy ? 'በመሰረዝ ላይ...' : 'አዎ፣ ሰርዝ'}
                                  </button>
                                  <button
                                    type="button"
                                    className="review-action-btn"
                                    onClick={() => setConfirmDeleteId(null)}
                                    disabled={isBusy}
                                  >
                                    ተው
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="review-action-btn"
                                    onClick={() => startEditingReview(item)}
                                    disabled={Boolean(busyReviewId)}
                                  >
                                    አስተካክል
                                  </button>
                                  <button
                                    type="button"
                                    className="review-action-btn is-danger"
                                    onClick={() => {
                                      cancelEditingReview()
                                      setConfirmDeleteId(item.id)
                                    }}
                                    disabled={Boolean(busyReviewId)}
                                  >
                                    ሰርዝ
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </article>
                )
              })
            )}
          </div>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="contact-top reveal" data-reveal>
          <span className="eyebrow">የእኛ በር ክፍት ነው</span>
          <h2>
            እንገናኝ።
            <br />
            <em>ማዕዳችን ይጠብቅዎታል።</em>
          </h2>
        </div>
        <div className="contact-card reveal" data-reveal>
          <div>
            <span className="eyebrow dark-eyebrow">አድራሻ</span>
            <p>
              ሰሚት ሳፋሪ ፍየል ቤት
              <br />
              ከዊና ጁስ ጀርባ
            </p>
            <a
              className="maps-button"
              href="https://www.google.com/maps/place/Guchel+ma%E2%80%99ed/@9.0107274,38.8504039,755m/data=!3m2!1e3!4b1!4m6!3m5!1s0x164b9b004b6860c9:0x4249889eaf84c18f!8m2!3d9.0107221!4d38.8529788!16s%2Fg%2F11yltt14gy?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D"
              target="_blank"
              rel="noreferrer"
            >
              <LocationIcon />
              <span>Maps ↗</span>
            </a>
          </div>
          <div>
            <span className="eyebrow dark-eyebrow">ስልክ</span>
            <a
              className="phone-link"
              href="tel:0965080879"
              onClick={() => trackEvent('order_call', null, 'general')}
            >
              <PhoneIcon />
              <span>096 508 0879</span>
            </a>
            <a
              className="phone-link"
              href="tel:0978760303"
              onClick={() => trackEvent('order_call', null, 'general')}
            >
              <PhoneIcon />
              <span>097 876 0303</span>
            </a>
          </div>
          <a
            className="contact-order"
            href={DEFAULT_BEU_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackEvent('order_beu', null, 'general')}
          >
            በBEU ያዝዙ ↗
          </a>
        </div>
      </section>

      <footer>
        <a className="footer-brand" href="#home">
          ጉቸል ማዕድ
        </a>
        <span>በትጋት የተሰራ፣ በፍቅር የቀረበ</span>
        <a href="#home">ወደ ላይ ↑</a>
        <small>© 2025 GUCHEL MAED · ADDIS ABABA</small>
      </footer>

      {hoveredDish && !selected && (
        <div
          className={`dish-hover-preview${hoveredDish.item.thumbnail_url ? ' has-photo' : ''}`}
          aria-hidden="true"
          style={{ transform: `translate3d(${hoveredDish.x}px, ${hoveredDish.y}px, 0)` }}
        >
          {hoveredDish.item.thumbnail_url ? (
            <img
              className="dish-hover-img"
              src={assetSrc(hoveredDish.item.thumbnail_url)}
              alt=""
            />
          ) : (
            <PlatePlaceholderIcon className="dish-hover-svg" />
          )}
        </div>
      )}

      {selected && (
        <div
          className="dish-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.name} ለማዘዝ`}
          onClick={() => setSelected(null)}
        >
          <button className="overlay-close" aria-label="ዝጋ" onClick={() => setSelected(null)}>
            ×
          </button>
          <div className="dish-preview" onClick={(event) => event.stopPropagation()}>
            <div
              className={`dish-preview-placeholder${selected.thumbnail_url ? ' has-photo' : ''}`}
              aria-hidden={!selected.thumbnail_url}
            >
              {selected.thumbnail_url ? (
                <img
                  className="dish-modal-img"
                  src={assetSrc(selected.thumbnail_url)}
                  alt={selected.name}
                />
              ) : (
                <PlatePlaceholderIcon className="dish-modal-svg" />
              )}
            </div>
            <div className="preview-content">
              <span className="eyebrow">ከጉቸል ማዕድ ጓዳ</span>
              <h2>{selected.name}</h2>
              {selected.price && <p className="preview-price">{selected.price}</p>}
              <span className="preview-rule" />

              {deliveryCheck.status === 'checking' && (
                <div className="delivery-notice is-checking">አካባቢዎን በማረጋገጥ ላይ...</div>
              )}

              {deliveryCheck.status === 'outside' && (
                <div className="delivery-notice is-outside">
                  <strong>የማድረስ ክልላችን ውስጥ አይደሉም</strong>
                </div>
              )}

              {(deliveryCheck.status === 'denied' || deliveryCheck.status === 'unsupported') && (
                <div className="delivery-notice is-denied">
                  <span>የቀጥታ ማድረስ አገልግሎትን ለማሳለጥ የLocation ፈቃድ ይስጡ ።</span>
                  {deliveryCheck.status === 'denied' && (
                    <button type="button" className="retry-location-btn" onClick={() => checkDeliveryRadius(true)}>
                      አካባቢዬን እንደገና አረጋግጥ
                    </button>
                  )}
                </div>
              )}

              <div className="order-options">
                {(deliveryCheck.status !== 'outside' || !selectedBeuAvailable) && (
                  <a
                    className="free-delivery-btn"
                    href="tel:0965080879"
                    onClick={() => trackEvent('order_call', selected.name, selected.category)}
                  >
                    <PhoneIcon size={17} />
                    <span>Free Delivery</span>
                  </a>
                )}
                {selectedBeuAvailable && (
                  <a
                    className={deliveryCheck.status === 'outside' ? 'beu-suggested-btn' : undefined}
                    href={selected.beu_url || DEFAULT_BEU_URL}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => trackEvent('order_beu', selected.name, selected.category)}
                  >
                    BEU Delivery ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
```[cite: 5]