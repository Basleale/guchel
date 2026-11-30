'use client'

import { useEffect, useRef, useState } from 'react'

const menu = {
  fasting: ['አገልግል','ሽሮ','በየአይነት','ምስር','ድርቆሽ','ተጋቢኖ','ሱፍ ፍትፍት','ጨጨብሳ','ጥብስ ተፈርሾ','ፉል','ፋታ','ቲማቲም ለብለብ','ፓስታ በስጎ','ፓስታ በአትክልት'],
  meat: ['ቅቅል','ቀይ ወጥ','ጥብስ ፍርፍር','ቋንጣ ፍርፍር','ክትፎ ፍርፍር','ድርቆሽ በቋንጣ','ፋታ በስጋ','እንቁላል በስጋ','ቦዘና','ጎመም በስጋ','የበግ ዱለት','የበሬ ዱለት','ምስር በስጋ','ፓስታ በስጋ'],
}
const gradientPalettes: number[][][] = [
  [[242, 230, 212], [223, 189, 140], [183, 128, 78], [101, 67, 43], [43, 27, 17]],
  [[239, 236, 214], [203, 202, 145], [145, 149, 92], [70, 82, 52], [28, 35, 22]],
  [[244, 227, 210], [219, 169, 130], [184, 111, 76], [104, 56, 41], [41, 23, 18]],
  [[242, 230, 212], [223, 189, 140], [183, 128, 78], [101, 67, 43], [43, 27, 17]],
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
  { type: 'cup', top: '5%', left: '63%', size: 28, duration: 18, delay: -4 },
  { type: 'plate', top: '3%', left: '84%', size: 34, duration: 21, delay: -9 },
  { type: 'utensils', top: '9%', left: '14%', size: 28, duration: 17, delay: -14 },
  { type: 'bowl', top: '11%', left: '34%', size: 32, duration: 20, delay: -3 },
  { type: 'chili', top: '10%', left: '54%', size: 24, duration: 15, delay: -12 },
  { type: 'leaf', top: '9%', left: '75%', size: 28, duration: 19, delay: -6 },
  { type: 'cup', top: '12%', left: '93%', size: 30, duration: 16, delay: -10 },
  { type: 'plate', top: '16%', left: '6%', size: 34, duration: 22, delay: -5 },
  { type: 'utensils', top: '18%', left: '26%', size: 26, duration: 17, delay: -13 },
  { type: 'chili', top: '19%', left: '47%', size: 24, duration: 18, delay: -8 },
  { type: 'bowl', top: '17%', left: '68%', size: 32, duration: 16, delay: -1 },
  { type: 'leaf', top: '20%', left: '88%', size: 30, duration: 20, delay: -15 },
  { type: 'cup', top: '24%', left: '11%', size: 30, duration: 17, delay: -6 },
  { type: 'plate', top: '26%', left: '32%', size: 34, duration: 21, delay: -11 },
  { type: 'utensils', top: '27%', left: '56%', size: 28, duration: 16, delay: -4 },
  { type: 'chili', top: '25%', left: '78%', size: 26, duration: 19, delay: -9 },
  { type: 'bowl', top: '29%', left: '94%', size: 32, duration: 15, delay: -12 },
  { type: 'leaf', top: '33%', left: '4%', size: 32, duration: 18, delay: -3 },
  { type: 'cup', top: '35%', left: '21%', size: 28, duration: 16, delay: -14 },
  { type: 'bowl', top: '36%', left: '43%', size: 30, duration: 20, delay: -7 },
  { type: 'plate', top: '34%', left: '65%', size: 36, duration: 17, delay: -2 },
  { type: 'utensils', top: '37%', left: '85%', size: 30, duration: 19, delay: -10 },
  { type: 'chili', top: '42%', left: '12%', size: 26, duration: 15, delay: -5 },
  { type: 'leaf', top: '44%', left: '33%', size: 28, duration: 21, delay: -13 },
  { type: 'cup', top: '45%', left: '54%', size: 30, duration: 17, delay: -8 },
  { type: 'bowl', top: '43%', left: '75%', size: 34, duration: 18, delay: -1 },
  { type: 'plate', top: '47%', left: '92%', size: 32, duration: 20, delay: -11 },
  { type: 'utensils', top: '51%', left: '7%', size: 28, duration: 16, delay: -6 },
  { type: 'chili', top: '53%', left: '27%', size: 26, duration: 19, delay: -15 },
  { type: 'leaf', top: '52%', left: '49%', size: 32, duration: 17, delay: -4 },
  { type: 'cup', top: '54%', left: '70%', size: 28, duration: 15, delay: -9 },
  { type: 'bowl', top: '56%', left: '89%', size: 30, duration: 18, delay: -3 },
  { type: 'plate', top: '60%', left: '15%', size: 34, duration: 21, delay: -7 },
  { type: 'utensils', top: '62%', left: '36%', size: 28, duration: 16, delay: -12 },
  { type: 'chili', top: '63%', left: '58%', size: 24, duration: 19, delay: -2 },
  { type: 'leaf', top: '61%', left: '79%', size: 30, duration: 17, delay: -10 },
  { type: 'cup', top: '66%', left: '5%', size: 28, duration: 20, delay: -5 },
  { type: 'bowl', top: '69%', left: '24%', size: 32, duration: 15, delay: -13 },
  { type: 'plate', top: '70%', left: '46%', size: 34, duration: 18, delay: -8 },
  { type: 'utensils', top: '68%', left: '67%', size: 26, duration: 21, delay: -1 },
  { type: 'chili', top: '72%', left: '87%', size: 28, duration: 16, delay: -14 },
  { type: 'leaf', top: '77%', left: '11%', size: 30, duration: 19, delay: -6 },
  { type: 'cup', top: '79%', left: '32%', size: 28, duration: 17, delay: -11 },
  { type: 'bowl', top: '80%', left: '53%', size: 32, duration: 20, delay: -4 },
  { type: 'plate', top: '78%', left: '74%', size: 34, duration: 15, delay: -9 },
  { type: 'utensils', top: '82%', left: '93%', size: 28, duration: 18, delay: -3 },
  { type: 'chili', top: '87%', left: '6%', size: 26, duration: 17, delay: -12 },
  { type: 'leaf', top: '89%', left: '26%', size: 30, duration: 19, delay: -7 },
  { type: 'cup', top: '91%', left: '48%', size: 28, duration: 16, delay: -2 },
  { type: 'bowl', top: '88%', left: '69%', size: 32, duration: 21, delay: -15 },
  { type: 'plate', top: '93%', left: '88%', size: 34, duration: 18, delay: -5 },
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
    case 'cup':
      return (
        <svg {...props}>
          <path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Z" />
          <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
          <path d="M9 5c0-1 1-1.5 1-2.5" />
          <path d="M13 5c0-1 1-1.5 1-2.5" />
        </svg>
      )
    case 'leaf':
      return (
        <svg {...props}>
          <path d="M19 5c-6 0-12 4-13 12 8 1 13-5 13-12Z" />
          <path d="M6 17c3-3 7-6 12-10" />
        </svg>
      )
    case 'plate':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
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

export default function Page() {
  const [selected, setSelected] = useState<string | null>(null)
  const [hoveredDish, setHoveredDish] = useState<{ src: string; x: number; y: number } | null>(null)
  const [mobileNav, setMobileNav] = useState(false)
  const [logoDocked, setLogoDocked] = useState(false)
  const [heroLogoVisible, setHeroLogoVisible] = useState(false)
  const [videoEnded, setVideoEnded] = useState(false)
  const [isDraggingThumb, setIsDraggingThumb] = useState(false)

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
    <header className={`site-header${logoDocked ? ' is-scrolled' : ''}`}><div className="header-brand-space" aria-hidden="true"/><button className="menu-toggle" aria-label={mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'} aria-expanded={mobileNav && logoDocked} aria-controls="site-navigation" onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'}</button><nav id="site-navigation" className={mobileNav && logoDocked ? 'nav-open' : ''}><a href="#story" onClick={() => setMobileNav(false)}>ስለ እኛ</a><a href="#contact" onClick={() => setMobileNav(false)}>አድራሻ</a><a className="nav-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">ይዘዙ ↗</a></nav></header>
    <img ref={logoRef} className={`hero-logo${logoDocked ? ' logo-docked' : ''}`} src="/Mlog.png" alt="ጉቸል ማዕድ" onAnimationEnd={() => setHeroLogoVisible(true)}/>

    <section ref={heroSectionRef} className="hero" id="home" aria-label="ጉቸል ማዕድ እንኳን ደህና መጡ">
      <video ref={heroVideoRef} className={`hero-video${heroLogoVisible ? ' video-dimmed' : ''}${videoEnded ? ' video-ended' : ''}`} autoPlay muted playsInline preload="auto" onCanPlay={(event) => event.currentTarget.classList.add('video-ready')} onEnded={() => setVideoEnded(true)}><source src="/Int.mp4" type="video/mp4"/></video>
      <div className={`hero-shade${heroLogoVisible || videoEnded ? ' is-dimmed' : ''}`}/><span className="eyebrow hero-eyebrow">ምግብ፣ ባህል፣ ቤት</span><div className="hero-copy"><p>በትጋት የተሰራ፣ በፍቅር የቀረበ</p><div className="hero-quicklinks"><a href="#story">ስለ እኛ</a><a href="#contact">አድራሻ</a></div></div>
      <div className="hero-meta"><span>ADDIS ABABA · ETHIOPIA</span><span>01 — 03</span></div>
    </section>

    <section className="menu-section" id="menu">
      <div className="section-intro"><div className="section-intro-copy reveal" data-reveal><h1>የቤት ጣዕም</h1><p className="section-intro-tagline">Made With Mom!</p></div><div className="section-intro-art" data-intro-spin><img src={foodImages[0]} alt="የቤት ልዩ የፆም ምግብ" loading="eager" decoding="async"/></div></div>
      <div className="menu-category meat-category"><div className="category-heading reveal" data-reveal><span className="category-number">01 / 02</span><div><span className="eyebrow dark-eyebrow">የባህል ማዕድ</span><h2>የፍስክ</h2></div><p>የተመረጡ የስጋ ምግቦች</p></div><div className="menu-layout"><div className="food-stack" aria-label="የፍስክ ምግቦች ፎቶዎች">{foodImages.slice(4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፍስክ ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 1).padStart(2, '0')}</span></div>)}</div><div className="menu-list">{renderItems(menu.meat, 0)}</div></div></div>
      <div className="menu-category fasting-category"><div className="category-heading reveal" data-reveal><span className="category-number">02 / 02</span><div><span className="eyebrow dark-eyebrow">በእፅዋት የተሞላ</span><h2>የፆም</h2></div><p>ቀለምና ጣዕም በአንድ ማዕድ</p></div><div className="menu-layout"><div className="food-stack fasting-stack" aria-label="የፆም ምግቦች ፎቶዎች">{foodImages.slice(0, 4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፆም ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 5).padStart(2, '0')}</span></div>)}</div><div className="menu-list">{renderItems(menu.fasting, 14)}</div></div></div>
      <div className="specials reveal" data-reveal><div className="special-title"><span className="eyebrow dark-eyebrow">ለመጋራት የተዘጋጀ</span><h3>የቤት ልዩ ምርጫ</h3><p>ለሁለትም ሆነ ለመላው ቤተሰብ።</p></div><div className="special-column"><h4>ጁስ <span>FRESH JUICE</span></h4>{renderItems(juices, 0)}</div><div className="special-column"><h4>ሃፍ ሃፍ <span>በምርጫ</span></h4>{renderItems(hafHaf, 3)}</div></div>
      <div className="menu-cta"><span>የሚወዱትን ይምረጡ</span><a href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">BEU Delivery ↗</a></div>
    </section>

    <section className="story-section" id="story"><div className="story-image reveal" data-reveal><img src="/Fisk 2.png" alt="በጋራ የሚቀርብ የኢትዮጵያ ምግብ" loading="lazy"/><span>ከእኛ ጓዳ ወደ እርስዎ ገበታ</span></div><div className="story-copy reveal" data-reveal><span className="eyebrow">የጉቸል ታሪክ</span><h2>ታታሪ እጆች።<br/><em>ሙሉ ልብ።</em></h2><p>በባህላችን «ጉቸል» ማለት ታታሪ፣ ብርቱ እና ለሥራው የማይታክት ማለት ነው። ይህ ስም የተወለደው ሌሊቱን ሙሉ ሳይሰለቹ፣ ቀኑን ሙሉ ሳይደክሙ፣ ለቤተሰብና ለእንግዳ ምርጡን ለማቅረብ ከሚተጉ እናቶችና አባቶች መንፈስ ነው። እውነተኛ የኢትዮጵያ ምግብ ትዕግሥትን፣ ብርታትን እና ሙሉ ልብን ይጠይቃል።</p><p>በጉቸል ማዕድ ጓዳ ውስጥ እያንዳንዱ ምግብ የትጋት ውጤት ነው። ቅመማ ቅመሙ በጥንቃቄ ይዘጋጃል፤ ሽንኩርቱ እስኪበስልና ጣዕሙን እስኪሰጥ ድረስ በእርጋታ ይቁላላል። እንጀራችንም ሆነ ወጣችን «እንግዳዬ ምርጡን ይብላ» በሚል የጉቸልነት መንፈስ ይሰናዳል።</p><p>ከመጀመሪያው ሰላምታ እስከ መጨረሻው የቡና ሥነ-ሥርዓት ድረስ፣ እያንዳንዱ እንግዳ ክብርና ፍቅር እንዲሰማው ሳንታክት እንተጋለን።</p><strong>ጉቸል ማዕድ — በትጋት የተሰራ፣ በፍቅር የቀረበ!</strong></div></section>

    <section className="contact-section" id="contact"><div className="contact-top reveal" data-reveal><span className="eyebrow">የእኛ በር ክፍት ነው</span><h2>እንገናኝ።<br/><em>ማዕዳችን ይጠብቅዎታል!</em></h2></div><div className="contact-card reveal" data-reveal><div><span className="eyebrow dark-eyebrow">አድራሻ</span><p>ሰሚት ሳፋሪ ፍየል ቤት<br/>ከዊና ጁስ ጀርባ</p></div><div><span className="eyebrow dark-eyebrow">ስልክ</span><a href="tel:0965080879">096 508 0879</a><a href="tel:0979690303">097 969 0303</a></div><a className="contact-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">በBEU ያዝዙ ↗</a></div></section>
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