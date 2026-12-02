'use client'

import { useEffect, useRef, useState } from 'react'

type ReviewItem = {
  index: number
  name: string
  review: string
}

const menu = {
  fasting: ['አገልግል','ሽሮ','በየአይነት','ምስር','ድርቆሽ','ተጋቢኖ','ሱፍ ፍትፍት','ጨጨብሳ','ጥብስ ተፈርሾ','ፉል','ፋታ','ቲማቲም ለብለብ','ፓስታ በስጎ','ፓስታ በአትክልት'],
  meat: ['ቅቅል','ቀይ ወጥ','ጥብስ ፍርፍር','ቋንጣ ፍርፍር','ክትፎ ፍርፍር','ድርቆሽ በቋንጣ','ፋታ በስጋ','እንቁላል በስጋ','ቦዘና','ጎመም በስጋ','የበግ ዱለት','የበሬ ዱለት','ምስር በስጋ','ፓስታ በስጋ'],
}

/* Warm, popping restaurant palettes — dominant rich brown with amber, honey & terracotta (no green wash) */
const gradientPalettes: number[][][] = [
  [[248, 232, 208], [232, 184, 122], [192, 118, 56], [104, 56, 30], [38, 20, 12]],
  [[250, 229, 204], [228, 166, 108], [186, 98, 54], [98, 46, 26], [36, 17, 11]],
  [[246, 231, 208], [226, 176, 114], [178, 108, 52], [94, 52, 28], [34, 18, 11]],
  [[248, 232, 208], [232, 184, 122], [192, 118, 56], [104, 56, 30], [38, 20, 12]],
]
const blendGradientColor = (from: number[], to: number[], amount: number) =>
  `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount)).join(' ')})`

const foodImages = [
  '/Fast 4.png',
  '/Fast 2.png',
  '/Fast 3.png',
  '/Fast 1.png',
  '/Fisk 3.png',
  '/Fisk 1.png',
  '/Fisk 2.png',
  '/Fisk 4.png',
]
const juices = ['ሱፍ ጁስ','ተልባ ጁስ','አቮካዶ ጁስ']
const hafHaf = ['ሽሮ','ፍርፍር','ቲማቲም ለብለብ','ፓስታ በአትክልት','ሱፍ','አልጫ','ተልባ','ድርቆሽ','ሱፍ','ምስር','ፓስታ በስጎ']

const getDishImage = (dish: string) =>
  foodImages[menu.meat.concat(menu.fasting).indexOf(dish) % foodImages.length] || foodImages[0]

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

function PhoneIcon() {
  return (
    <svg
      className="phone-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
    </svg>
  )
}

export default function Page() {
  const [selected, setSelected] = useState<string | null>(null)
  const [hoveredDish, setHoveredDish] = useState<{ src: string; x: number; y: number } | null>(null)
  const [mobileNav, setMobileNav] = useState(false)
  const [logoDocked, setLogoDocked] = useState(false)
  const [heroLogoVisible, setHeroLogoVisible] = useState(false)
  const [videoEnded, setVideoEnded] = useState(false)
  const [isDraggingThumb, setIsDraggingThumb] = useState(false)
  const [isMobileVideo, setIsMobileVideo] = useState(false)

  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [reviewerName, setReviewerName] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewStatus, setReviewStatus] = useState<string | null>(null)

  const logoRef = useRef<HTMLImageElement | null>(null)
  const frameLeftRef = useRef<HTMLDivElement | null>(null)
  const frameRightRef = useRef<HTMLDivElement | null>(null)
  const heroSectionRef = useRef<HTMLElement | null>(null)
  const heroVideoRef = useRef<HTMLVideoElement | null>(null)
  const heroWasOutRef = useRef(false)
  const dragStateRef = useRef<{ startY: number; startScrollY: number; maxThumbY: number; scrollableDistance: number } | null>(null)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  useEffect(() => {
    fetch('/api/reviews', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { reviews: [] }))
      .then((data) => {
        if (Array.isArray(data.reviews)) setReviews(data.reviews)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 800px)')
    const syncVideoSource = () => setIsMobileVideo(mediaQuery.matches)
    syncVideoSource()
    mediaQuery.addEventListener('change', syncVideoSource)
    return () => mediaQuery.removeEventListener('change', syncVideoSource)
  }, [])

  useEffect(() => {
    let frame = 0
    let previousDocked = window.scrollY > 0

    const updateVisibility = () => {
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
        if (!docked) setMobileNav(false)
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
  }, [])

  const handleReviewSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!reviewerName.trim() || !reviewText.trim() || submittingReview) return
    setSubmittingReview(true)
    setReviewStatus(null)
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: reviewerName, review: reviewText }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data) {
        if (Array.isArray(data.reviews)) setReviews(data.reviews)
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

  const updateHoverPosition = (dish: string, clientX: number, clientY: number) => {
    const previewWidth = 220
    const previewHeight = 220
    const offset = 22
    const x = clientX + offset + previewWidth > window.innerWidth - 36
      ? Math.max(24, clientX - previewWidth - offset)
      : clientX + offset
    const y = Math.min(
      Math.max(20, clientY - previewHeight / 2),
      window.innerHeight - previewHeight - 20
    )
    setHoveredDish({ src: getDishImage(dish), x, y })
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

  const renderItems = (items: string[], offset = 0) => items.map((item, index) => (
    <button
      className="dish-row"
      data-ratchet
      key={`${item}-${index}`}
      onClick={() => { setHoveredDish(null); setSelected(item) }}
      onMouseEnter={(event) => updateHoverPosition(item, event.clientX, event.clientY)}
      onMouseMove={(event) => updateHoverPosition(item, event.clientX, event.clientY)}
      onMouseLeave={() => setHoveredDish(null)}
    >
      <img className="dish-row-thumb" src={getDishImage(item)} alt="" loading="lazy" aria-hidden="true" />
      <span>{item}</span><i aria-hidden="true"/><span className="dish-arrow">↗</span>
      <span className="sr-only">የ{item} ምግብን ለማዘዝ ይምረጡ</span>
      <span className="dish-index">{String(index + offset + 1).padStart(2, '0')}</span>
    </button>
  ))

  return <main>
    <div className="ambient-backdrop" aria-hidden="true"/>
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
    <div className="site-frame site-frame-left" aria-hidden="true"><div ref={frameLeftRef} className="site-frame-inner"/></div>
    <div className="site-frame site-frame-right" aria-hidden="true"><div ref={frameRightRef} className="site-frame-inner"/></div>
    <div className="site-frame-mobile site-frame-top" aria-hidden="true"/>
    <div className="site-frame-mobile site-frame-bottom" aria-hidden="true"/>
    <div className="site-vignette" aria-hidden="true"/>
    <div className="custom-scroll-track" aria-hidden="true" onClick={handleTrackClick}>
      <div
        className={`custom-scroll-thumb${isDraggingThumb ? ' is-dragging' : ''}`}
        onPointerDown={handleThumbPointerDown}
        onPointerMove={handleThumbPointerMove}
        onPointerUp={handleThumbPointerUp}
        onPointerCancel={handleThumbPointerUp}
      />
    </div>
    <header className={`site-header${logoDocked ? ' is-scrolled' : ''}`}><div className="header-brand-space" aria-hidden="true"/><button className="menu-toggle" aria-label={mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'} aria-expanded={mobileNav && logoDocked} aria-controls="site-navigation" onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'}</button><nav id="site-navigation" className={mobileNav && logoDocked ? 'nav-open' : ''}><a href="#story" onClick={() => setMobileNav(false)}>ስለ እኛ</a><a href="#reviews" onClick={() => setMobileNav(false)}>አስተያየቶች</a><a href="#contact" onClick={() => setMobileNav(false)}>አድራሻ</a><a className="nav-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">ይዘዙ ↗</a></nav></header>
    <img ref={logoRef} className={`hero-logo${logoDocked ? ' logo-docked' : ''}`} src="/Mlog.png" alt="ጉቸል ማዕድ" onAnimationEnd={() => setHeroLogoVisible(true)}/>

    <section ref={heroSectionRef} className="hero" id="home" aria-label="ጉቸል ማዕድ እንኳን ደህና መጡ">
      <video
        key={isMobileVideo ? 'mobile-video' : 'desktop-video'}
        ref={heroVideoRef}
        className={`hero-video${heroLogoVisible ? ' video-dimmed' : ''}${videoEnded ? ' video-ended' : ''}`}
        autoPlay
        muted
        playsInline
        preload="auto"
        onCanPlay={(event) => event.currentTarget.classList.add('video-ready')}
        onEnded={() => setVideoEnded(true)}
      >
        <source src={isMobileVideo ? '/Intmob.mp4' : '/Int.mp4'} type="video/mp4"/>
      </video>
      <div className={`hero-shade${heroLogoVisible || videoEnded ? ' is-dimmed' : ''}`}/><span className="eyebrow hero-eyebrow">ምግብ፣ ባህል፣ ቤት</span><div className="hero-copy"><p>በትጋት የተሰራ፣ በፍቅር የቀረበ</p><div className="hero-quicklinks"><a className="hero-review-btn" href="#reviews">አስተያየት ይስጡ</a></div></div>
      <div className="hero-meta"><span>ADDIS ABABA · ETHIOPIA</span><span>01 — 03</span></div>
    </section>

    <section className="menu-section" id="menu">
      <div className="section-intro"><div className="section-intro-copy reveal" data-reveal><h1>የቤት ጣዕም</h1><p className="section-intro-tagline">Made With Mom!</p></div><div className="section-intro-art" data-intro-spin><img src={foodImages[0]} alt="የቤት ልዩ የፆም ምግብ" loading="eager" decoding="async"/></div></div>
      <div className="menu-category meat-category"><div className="category-heading reveal" data-reveal><span className="category-number">01 / 02</span><div><span className="eyebrow dark-eyebrow">የባህል ማዕድ</span><h2>የፍስክ</h2></div><p>የተመረጡ የስጋ ምግቦች</p></div><div className="menu-layout"><div className="food-stack" aria-label="የፍስክ ምግቦች ፎቶዎች">{foodImages.slice(4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፍስክ ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 1).padStart(2, '0')}</span></div>)}</div><div className="menu-list">{renderItems(menu.meat, 0)}</div></div></div>
      <div className="menu-category fasting-category"><div className="category-heading reveal" data-reveal><span className="category-number">02 / 02</span><div><span className="eyebrow dark-eyebrow">በእፅዋት የተሞላ</span><h2>የፆም</h2></div><p>ቀለምና ጣዕም በአንድ ማዕድ</p></div><div className="menu-layout"><div className="food-stack fasting-stack" aria-label="የፆም ምግቦች ፎቶዎች">{foodImages.slice(0, 4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፆም ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 5).padStart(2, '0')}</span></div>)}</div><div className="menu-list">{renderItems(menu.fasting, 14)}</div></div></div>
      <div className="specials reveal" data-reveal><div className="special-title"><span className="eyebrow dark-eyebrow">ለመጋራት የተዘጋጀ</span><h3>የቤት ልዩ ምርጫ</h3><p>ለሁለትም ሆነ ለመላው ቤተሰብ።</p></div><div className="special-column"><h4>ጁስ <span>FRESH JUICE</span></h4>{renderItems(juices, 0)}</div><div className="special-column"><h4>ሃፍ ሃፍ <span>በምርጫ</span></h4>{renderItems(hafHaf, 3)}</div></div>
      <div className="menu-cta"><span>የሚወዱትን ይምረጡ</span><a href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">BEU Delivery ↗</a></div>
    </section>

    <section className="story-section" id="story"><div className="story-image reveal" data-reveal><img src="/Fisk 2.png" alt="በጋራ የሚቀርብ የኢትዮጵያ ምግብ" loading="lazy"/><span>ከእኛ ጓዳ ወደ እርስዎ ማዕድ</span></div><div className="story-copy reveal" data-reveal><span className="eyebrow">የጉቸል ታሪክ</span><h2>ታታሪ እጆች።<br/><em>ሙሉ ልብ።</em></h2><p>በባህላችን «ጉቸል» ማለት ታታሪ፣ ብርቱ እና ለሥራው የማይታክት ማለት ነው። ይህ ስም የተወለደው ሌሊቱን ሙሉ ሳይሰለቹ፣ ቀኑን ሙሉ ሳይደክሙ፣ ለቤተሰብና ለእንግዳ ምርጡን ለማቅረብ ከሚተጉ እናቶችና አባቶች መንፈስ ነው። እውነተኛ የኢትዮጵያ ምግብ ትዕግሥትን፣ ብርታትን እና ሙሉ ልብን ይጠይቃል።</p><p>በጉቸል ማዕድ ጓዳ ውስጥ እያንዳንዱ ምግብ የትጋት ውጤት ነው። ቅመማ ቅመሙ በጥንቃቄ ይዘጋጃል፤ ሽንኩርቱ እስኪበስልና ጣዕሙን እስኪሰጥ ድረስ በእርጋታ ይቁላላል። እንጀራችንም ሆነ ወጣችን «እንግዳዬ ምርጡን ይብላ» በሚል የጉቸልነት መንፈስ ይሰናዳል።</p><p>ከመጀመሪያው ሰላምታ እስከ መጨረሻው የቡና ሥነ-ሥርዓት ድረስ፣ እያንዳንዱ እንግዳ ክብርና ፍቅር እንዲሰማው ሳንታክት እንተጋለን።</p><strong>ጉቸል ማዕድ — በትጋት የተሰራ፣ በፍቅር የቀረበ!</strong></div></section>

    <section className="reviews-section" id="reviews">
      <div className="reviews-header reveal" data-reveal>
        <span className="eyebrow">የእንግዶቻችን ድምፅ</span>
        <h2>አስተያየት ይስጡ።<br/><em>ጣዕሙን ያጋሩ።</em></h2>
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
            reviews.map((item) => (
              <article className="review-card" key={item.index}>
                <p className="review-body">“{item.review}”</p>
                <div className="review-meta">
                  <strong>{item.name}</strong>
                  <span>#{String(item.index).padStart(2, '0')}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>

    <section className="contact-section" id="contact">
      <div className="contact-top reveal" data-reveal>
        <span className="eyebrow">የእኛ በር ክፍት ነው</span>
        <h2>እንገናኝ።<br/><em>ማዕዳችን ይጠብቅዎታል።</em></h2>
      </div>
      <div className="contact-card reveal" data-reveal>
        <div>
          <span className="eyebrow dark-eyebrow">አድራሻ</span>
          <p>ሰሚት ሳፋሪ ፍየል ቤት<br/>ከዊና ጁስ ጀርባ</p>
          <a
            className="maps-button"
            href="https://www.google.com/maps/place/Guchel+ma%E2%80%99ed/@9.0107274,38.8504039,755m/data=!3m2!1e3!4b1!4m6!3m5!1s0x164b9b004b6860c9:0x4249889eaf84c18f!8m2!3d9.0107221!4d38.8529788!16s%2Fg%2F11yltt14gy?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D"
            target="_blank"
            rel="noreferrer"
          >
            Maps ↗
          </a>
        </div>
        <div>
          <span className="eyebrow dark-eyebrow">ስልክ</span>
          <a className="phone-link" href="tel:0965080879"><PhoneIcon /><span>096 508 0879</span></a>
          <a className="phone-link" href="tel:0979690303"><PhoneIcon /><span>097 969 0303</span></a>
        </div>
        <a className="contact-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">በBEU ያዝዙ ↗</a>
      </div>
    </section>
    <footer><a className="footer-brand" href="#home">ጉቸል ማዕድ</a><span>በትጋት የተሰራ፣ በፍቅር የቀረበ</span><a href="#home">ወደ ላይ ↑</a><small>© 2025 GUCHEL MAED · ADDIS ABABA</small></footer>

    {hoveredDish && !selected && (
      <div
        className="dish-hover-preview"
        aria-hidden="true"
        style={{ transform: `translate3d(${hoveredDish.x}px, ${hoveredDish.y}px, 0)` }}
      >
        <img src={hoveredDish.src} alt="" />
      </div>
    )}

    {selected && <div className="dish-overlay" role="dialog" aria-modal="true" aria-label={`${selected} ለማዘዝ`} onClick={() => setSelected(null)}><button className="overlay-close" aria-label="ዝጋ" onClick={() => setSelected(null)}>×</button><div className="dish-preview" onClick={(event) => event.stopPropagation()}><img src={getDishImage(selected)} alt={`${selected} ምግብ`}/><div className="preview-content"><span className="eyebrow">ከጉቸል ማዕድ ጓዳ</span><h2>{selected}</h2><span className="preview-rule"/><button onClick={() => setSelected(null)}>ለማዘዝ <span>↗</span></button><div className="order-options"><a href="tel:0965080879">ለመደወል</a><a href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">BEU Delivery ↗</a></div></div></div></div>}
  </main>
}