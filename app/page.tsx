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
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fast%204-1kRoCYqUVOPOnvU27DdoAVs6AEFzKv.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fast%202-JqzEpDmMd6x2Kgk0XpzJhyJxh82oML.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fast%203-vakTaUFEDuGtit9cLeJ6RcHoF48x1I.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fast%201-ytkHMRVfuHXUzAl1WaU2NwBt55Ev8G.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fisk%203-wamSeeYwjlttf6dh17fGYAmpiLJywz.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fisk%201-kXRXzVgVmX7AC3OIv6ptPW8J1ZthW0.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fisk%202-nRb4KQOatejP421WQgfkWvQN0iXzg7.png',
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fast%204-1kRoCYqUVOPOnvU27DdoAVs6AEFzKv.png',
]
const juices = ['ሱፍ ጁስ','ተልባ ጁስ','አቮካዶ ጁስ']
const hafHaf = ['ሽሮ','ፍርፍር','ቲማቲም ለብለብ','ፓስታ በአትክልት','ሱፍ','አልጫ','ተልባ','ድርቆሽ','ሱፍ','ምስር','ፓስታ በስጎ']

export default function Page() {
  const [selected, setSelected] = useState<string | null>(null)
  const [mobileNav, setMobileNav] = useState(false)
  const [logoDocked, setLogoDocked] = useState(false)
  const [heroLogoVisible, setHeroLogoVisible] = useState(false)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimers = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    if (dismissTimer.current) clearTimeout(dismissTimer.current)
    hoverTimer.current = null
    dismissTimer.current = null
  }

  const schedulePreview = (item: string) => {
    clearTimers()
    hoverTimer.current = setTimeout(() => setSelected(item), 1500)
  }

  const scheduleDismiss = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    dismissTimer.current = setTimeout(() => setSelected(null), 350)
  }
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-reveal]')
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target) }
    }), { threshold: 0.25, rootMargin: '0px 0px -15% 0px' })
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let frame = 0
    let previousDocked = false
    const updatePageMotion = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const scrollableDistance = document.documentElement.scrollHeight - window.innerHeight
        const progress = scrollableDistance > 0 ? window.scrollY / scrollableDistance : 0
        const boundedProgress = Math.min(1, Math.max(0, progress))
        const rootStyle = document.documentElement.style
        rootStyle.setProperty('--gradient-position', `${boundedProgress * 100}%`)

        const paletteProgress = boundedProgress * (gradientPalettes.length - 1)
        const paletteIndex = Math.min(Math.floor(paletteProgress), gradientPalettes.length - 2)
        const paletteBlend = paletteProgress - paletteIndex
        gradientPalettes[paletteIndex].forEach((color, index) => {
          rootStyle.setProperty(`--gradient-stop-${index}`, blendGradientColor(color, gradientPalettes[paletteIndex + 1][index], paletteBlend))
        })

        const docked = window.scrollY >= 3
        if (docked !== previousDocked) {
          previousDocked = docked
          setLogoDocked(docked)
          if (!docked) setMobileNav(false)
        }
      })
    }

    updatePageMotion()
    window.addEventListener('scroll', updatePageMotion, { passive: true })
    window.addEventListener('resize', updatePageMotion)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updatePageMotion)
      window.removeEventListener('resize', updatePageMotion)
    }
  }, [])

  const renderItems = (items: string[], offset = 0) => items.map((item, index) => (
    <button className="dish-row" key={`${item}-${index}`} onClick={() => { clearTimers(); setSelected(item) }} onPointerEnter={(event) => { if (event.pointerType === 'mouse') schedulePreview(item) }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') scheduleDismiss() }} onFocus={() => { clearTimers(); setSelected(item) }}>
      <span>{item}</span><i aria-hidden="true"/><span className="dish-arrow">↗</span>
      <span className="sr-only">የ{item} ምግብን ለማዘዝ ይምረጡ</span>
      <span className="dish-index">{String(index + offset + 1).padStart(2, '0')}</span>
    </button>
  ))

  return <main>
    <div className="ambient-backdrop" aria-hidden="true"/><div className="site-vignette" aria-hidden="true"/>
    <header className={`site-header${logoDocked ? ' is-scrolled' : ''}`}><div className="header-brand-space" aria-hidden="true"/><button className="menu-toggle" aria-label={mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'} aria-expanded={mobileNav && logoDocked} aria-controls="site-navigation" onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? 'ዝጋ' : 'ማስፈንጠሪያዎች'}</button><nav id="site-navigation" className={mobileNav && logoDocked ? 'nav-open' : ''}><a href="#story" onClick={() => setMobileNav(false)}>ስለ እኛ</a><a href="#contact" onClick={() => setMobileNav(false)}>አድራሻ</a><a className="nav-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">ይዘዙ ↗</a></nav></header>
    <img className={`hero-logo${logoDocked ? ' logo-docked' : ''}`} src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Mlog-duyWRXjpfsAIwefh4c2H4jbcI1yR2G.png" alt="ጉቸል ማዕድ" onAnimationEnd={() => setHeroLogoVisible(true)}/>

    <section className="hero" id="home" aria-label="ጉቸል ማዕድ እንኳን ደህና መጡ">
      <video className={`hero-video${heroLogoVisible ? ' video-dimmed' : ''}`} autoPlay muted playsInline preload="auto" onCanPlay={(event) => event.currentTarget.classList.add('video-ready')} onEnded={(event) => event.currentTarget.classList.add('video-ended')}><source src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Int-ch2KU5mCT4MtclFjEHYH3BmJNIsYNW.mp4" type="video/mp4"/></video>
      <div className="hero-shade"/><span className="eyebrow hero-eyebrow">ምግብ፣ ባህል፣ ቤት</span><div className="hero-copy"><p>በትጋት የተሰራ፣ በፍቅር የቀረበ</p><div className="hero-quicklinks"><a href="#story">ስለ እኛ</a><a href="#contact">አድራሻ</a></div><a href="#menu" className="discover">ምናሌውን ይመልከቱ <span>↓</span></a></div>
      <div className="hero-meta"><span>ADDIS ABABA · ETHIOPIA</span><span>01 — 03</span></div>
    </section>

    <section className="menu-section" id="menu">
      <div className="section-intro reveal" data-reveal><div className="section-intro-copy"><h1>የቤት ጣዕም</h1><p className="section-intro-tagline">Made With Mom!</p></div><div className="section-intro-art"><img src={foodImages[0]} alt="የቤት ልዩ የፆም ምግብ" loading="lazy"/></div></div>
      <div className="menu-category meat-category"><div className="category-heading reveal" data-reveal><span className="category-number">01 / 02</span><div><span className="eyebrow dark-eyebrow">የባህል ማዕድ</span><h2>የፍስክ</h2></div><p>የተመረጡ የስጋ ምግቦች</p></div><div className="menu-layout"><div className="food-stack" aria-label="የፍስክ ምግቦች ፎቶዎች">{foodImages.slice(4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፍስክ ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 1).padStart(2, '0')}</span></div>)}</div><div className="menu-list reveal" data-reveal>{renderItems(menu.meat, 0)}</div></div></div>
      <div className="menu-category fasting-category"><div className="category-heading reveal" data-reveal><span className="category-number">02 / 02</span><div><span className="eyebrow dark-eyebrow">በእፅዋት የተሞላ</span><h2>የፆም</h2></div><p>ቀለምና ጣዕም በአንድ ማዕድ</p></div><div className="menu-layout"><div className="food-stack fasting-stack" aria-label="የፆም ምግቦች ፎቶዎች">{foodImages.slice(0, 4).map((src, i) => <div className={`food-tile tile-${i + 1} reveal`} data-reveal key={src + i}><img src={src} alt={`የፆም ምግብ ${i + 1}`} loading="lazy"/><span>ጉቸል ማዕድ · {String(i + 5).padStart(2, '0')}</span></div>)}</div><div className="menu-list reveal" data-reveal>{renderItems(menu.fasting, 14)}</div></div></div>
      <div className="specials reveal" data-reveal><div className="special-title"><span className="eyebrow dark-eyebrow">ለመጋራት የተዘጋጀ</span><h3>የቤት ልዩ ምርጫ</h3><p>ለሁለትም ሆነ ለመላው ቤተሰብ።</p></div><div className="special-column"><h4>ጁስ <span>FRESH JUICE</span></h4>{renderItems(juices, 0)}</div><div className="special-column"><h4>ሃፍ ሃፍ <span>በምርጫ</span></h4>{renderItems(hafHaf, 3)}</div></div>
      <div className="menu-cta"><span>የሚወዱትን ይምረጡ</span><a href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">BEU Delivery ↗</a></div>
    </section>

    <section className="story-section" id="story"><div className="story-image reveal" data-reveal><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Fisk%202-nRb4KQOatejP421WQgfkWvQN0iXzg7.png" alt="በጋራ የሚቀርብ የኢትዮጵያ ምግብ" loading="lazy"/><span>ከእኛ ጓዳ ወደ እርስዎ ማዕድ</span></div><div className="story-copy reveal" data-reveal><span className="eyebrow">የጉቸል ታሪክ</span><h2>ታታሪ እጆች።<br/><em>ሙሉ ልብ።</em></h2><p>በባህላችን «ጉቸል» ማለት ታታሪ፣ ብርቱ እና ለሥራው የማይታክት ማለት ነው። ይህ ስም የተወለደው ሌሊቱን ሙሉ ሳይሰለቹ፣ ቀኑን ሙሉ ሳይደክሙ፣ ለቤተሰብና ለእንግዳ ምርጡን ለማቅረብ ከሚተጉ እናቶችና አባቶች መንፈስ ነው። እውነተኛ የኢትዮጵያ ምግብ ትዕግሥትን፣ ብርታትን እና ሙሉ ልብን ይጠይቃል።</p><p>በጉቸል ማዕድ ጓዳ ውስጥ እያንዳንዱ ምግብ የትጋት ውጤት ነው። ቅመማ ቅመሙ በጥንቃቄ ይዘጋጃል፤ ሽንኩርቱ እስኪበስልና ጣዕሙን እስኪሰጥ ድረስ በእርጋታ ይቁላላል። እንጀራችንም ሆነ ወጣችን «እንግዳዬ ምርጡን ይብላ» በሚል የጉቸልነት መንፈስ ይሰናዳል።</p><p>ከመጀመሪያው ሰላምታ እስከ መጨረሻው የቡና ሥነ-ሥርዓት ድረስ፣ እያንዳንዱ እንግዳ ክብርና ፍቅር እንዲሰማው ሳንታክት እንተጋለን።</p><strong>ጉቸል ማዕድ — በትጋት የተሰራ፣ በፍቅር የቀረበ!</strong></div></section>

    <section className="contact-section" id="contact"><div className="contact-top reveal" data-reveal><span className="eyebrow">የእኛ በር ክፍት ነው</span><h2>እንገናኝ።<br/><em>ማዕዳችን ይጠብቃል።</em></h2></div><div className="contact-card reveal" data-reveal><div><span className="eyebrow dark-eyebrow">አድራሻ</span><p>ሰሚት ሳፋሪ ፍየል ቤት<br/>ከዋና ጁስ ጀርባ</p></div><div><span className="eyebrow dark-eyebrow">ስልክ</span><a href="tel:0965080879">096 508 0879</a><a href="tel:0979690303">097 969 0303</a></div><a className="contact-order" href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">በBEU ያዝዙ ↗</a></div></section>
    <footer><a className="footer-brand" href="#home">ጉቸል ማዕድ</a><span>በትጋት የተሰራ፣ በፍቅር የቀረበ</span><a href="#home">ወደ ላይ ↑</a><small>© 2025 GUCHEL MAED · ADDIS ABABA</small></footer>

    {selected && <div className="dish-overlay" role="dialog" aria-modal="true" aria-label={`${selected} ለማዘዝ`} onClick={() => { clearTimers(); setSelected(null) }} onPointerEnter={clearTimers} onPointerMove={(event) => { if (event.pointerType === 'mouse' && event.target instanceof Element && !event.target.closest('.dish-preview')) scheduleDismiss() }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setSelected(null) }}><button className="overlay-close" aria-label="ዝጋ" onClick={() => { clearTimers(); setSelected(null) }}>×</button><div className="dish-preview" onClick={(event) => event.stopPropagation()} onPointerEnter={clearTimers} onPointerLeave={scheduleDismiss}><img src={foodImages[menu.meat.concat(menu.fasting).indexOf(selected) % foodImages.length] || foodImages[0]} alt={`${selected} ምግብ`}/><div className="preview-content"><span className="eyebrow">ከጉቸል ማዕድ ጓዳ</span><h2>{selected}</h2><span className="preview-rule"/><button onClick={() => setSelected(null)}>ለማዘዝ <span>↗</span></button><div className="order-options"><a href="tel:0965080879">ለመደወል</a><a href="https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J" target="_blank" rel="noreferrer">BEU Delivery ↗</a></div></div></div></div>}
  </main>
}
