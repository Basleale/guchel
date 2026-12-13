'use client'

import { useCallback, useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

interface RelatedApplication {
  id?: string
  platform: string
  url?: string
}

type PlatformType = 'ios' | 'android' | 'windows' | 'mac' | 'other'

type PwaInstallButtonProps = {
  variant: 'public' | 'admin'
  visible?: boolean
  className?: string
  showSubtitle?: boolean
}

function detectPlatform(): PlatformType {
  if (typeof window === 'undefined') return 'other'
  const ua = window.navigator.userAgent || ''
  const isTouchMac =
    /Macintosh/i.test(ua) &&
    typeof window.navigator.maxTouchPoints === 'number' &&
    window.navigator.maxTouchPoints > 1

  if (/iPhone|iPad|iPod/i.test(ua) || isTouchMac) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Windows/i.test(ua)) return 'windows'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac'
  return 'other'
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true) return true
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true
  if (window.matchMedia?.('(display-mode: minimal-ui)').matches) return true
  if (window.matchMedia?.('(display-mode: fullscreen)').matches) return true
  if (window.matchMedia?.('(display-mode: window-controls-overlay)').matches) return true
  return false
}

export default function PwaInstallButton({
  variant,
  visible = true,
  className = '',
  showSubtitle = true,
}: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone, setIsStandalone] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [platform, setPlatform] = useState<PlatformType>('other')
  const [guideOpen, setGuideOpen] = useState(false)

  const appName = variant === 'admin' ? 'ጉቸል ADMIN' : 'ጉቸል ማዕድ'
  const manifestHref = variant === 'admin' ? '/manifest-aleka.json' : '/manifest.json'
  const iconPreviewSrc = `/api/pwa-icon?size=192&variant=${variant}`
  const installedStorageKey = `guchel_pwa_installed_${variant}`

  const markAsInstalled = useCallback(() => {
    setInstalled(true)
    setDeferredPrompt(null)
    setGuideOpen(false)
    try {
      window.localStorage.setItem(installedStorageKey, '1')
    } catch {
      // Ignore storage errors
    }
  }, [installedStorageKey])

  useEffect(() => {
    const standaloneNow = checkIsStandalone()
    setIsStandalone(standaloneNow)
    setPlatform(detectPlatform())

    if (standaloneNow) {
      markAsInstalled()
    } else {
      try {
        if (window.localStorage.getItem(installedStorageKey) === '1') {
          setInstalled(true)
        }
      } catch {
        // Ignore storage errors
      }
    }

    // Detect if already installed on Android/Windows even when opened in a normal browser tab
    const navWithRelated = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<RelatedApplication[]>
    }
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            markAsInstalled()
          }
        })
        .catch(() => {})
    }

    const existingManifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (existingManifest) {
      if (existingManifest.getAttribute('href') !== manifestHref) {
        existingManifest.setAttribute('href', manifestHref)
      }
    } else {
      const link = document.createElement('link')
      link.rel = 'manifest'
      link.href = manifestHref
      document.head.appendChild(link)
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      markAsInstalled()
    }

    const standaloneQuery = window.matchMedia?.('(display-mode: standalone)')
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsStandalone(true)
        markAsInstalled()
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)
    standaloneQuery?.addEventListener?.('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
      standaloneQuery?.removeEventListener?.('change', handleDisplayModeChange)
    }
  }, [manifestHref, installedStorageKey, markAsInstalled])

  useEffect(() => {
    if (!guideOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuideOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [guideOpen])

  const handleClick = useCallback(async () => {
    if (installing) return

    if (deferredPrompt) {
      setInstalling(true)
      try {
        await deferredPrompt.prompt()
        const choice = await deferredPrompt.userChoice
        if (choice.outcome === 'accepted') {
          markAsInstalled()
        }
      } catch {
        setGuideOpen(true)
      } finally {
        setInstalling(false)
      }
      return
    }

    setGuideOpen(true)
  }, [deferredPrompt, installing, markAsInstalled])

  if (!visible || isStandalone || installed) {
    return null
  }

  const buttonTitle =
    variant === 'admin'
      ? `Download ${appName}`
      : `${appName} — መተግበሪያውን ያውርዱ`

  return (
    <>
      <button
        type="button"
        className={`pwa-download-btn is-${variant}${className ? ` ${className}` : ''}`}
        onClick={handleClick}
        disabled={installing}
        aria-label={buttonTitle}
        title={buttonTitle}
      >
        <span className="pwa-dl-main">
          <span className="pwa-dl-icon-wrap" aria-hidden="true">
            <svg
              className="pwa-dl-svg"
              viewBox="0 0 36 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Arrow draws in, then does 2 quick downward bounces every 6s */}
              <g className="pwa-dl-arrow-group">
                <path
                  className="pwa-dl-arrow-stem"
                  d="M18 6v16"
                  pathLength={100}
                />
                <path
                  className="pwa-dl-arrow-head"
                  d="M11 15.5 18 22.5l7-7"
                  pathLength={100}
                />
              </g>

              {/* Base line */}
              <path
                className="pwa-dl-tray"
                d="M9 29h18"
                pathLength={100}
              />
            </svg>
          </span>
          <span className="pwa-dl-label">
            {installing ? 'Downloading...' : 'Download'}
          </span>
        </span>

        {showSubtitle && (
          <span className="pwa-dl-sub">መተግበሪያውን ያውርዱ</span>
        )}
      </button>

      {guideOpen && (
        <div
          className="pwa-guide-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Install ${appName}`}
          onClick={() => setGuideOpen(false)}
        >
          <div className="pwa-guide-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="pwa-guide-close"
              aria-label="Close"
              onClick={() => setGuideOpen(false)}
            >
              ×
            </button>

            <div className="pwa-guide-head">
              <img
                className="pwa-guide-icon"
                src={iconPreviewSrc}
                alt={appName}
                width={56}
                height={56}
              />
              <div>
                <span className="pwa-guide-eyebrow">
                  {variant === 'admin' ? 'ADMIN WEB APP' : 'WEB APP · ጉቸል ማዕድ'}
                </span>
                <h3>{appName}</h3>
              </div>
            </div>

            {platform === 'ios' ? (
              <div className="pwa-guide-body">
                <p>
                  {variant === 'admin'
                    ? `Add ${appName} to your iPhone or iPad Home Screen:`
                    : `${appName}ን በiPhone / iPad መነሻ ስክሪን ላይ ለመጫን፡`}
                </p>
                <ol className="pwa-guide-steps">
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Open this page in <strong>Safari</strong> and tap the{' '}
                        <strong>Share</strong> button <span className="pwa-key-pill">⎋</span> at the
                        bottom (or top) of the screen.
                      </>
                    ) : (
                      <>
                        በ<strong>Safari</strong> ውስጥ ከታች (ወይም ከላይ) ያለውን <strong>Share</strong>{' '}
                        <span className="pwa-key-pill">⎋</span> ቁልፍ ይጫኑ።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Scroll down and tap <strong>Add to Home Screen</strong>.
                      </>
                    ) : (
                      <>
                        ወደ ታች ያንሸራትቱና <strong>Add to Home Screen</strong> የሚለውን ይምረጡ።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Confirm the name <strong>{appName}</strong> and tap <strong>Add</strong>.
                      </>
                    ) : (
                      <>
                        ስሙ <strong>{appName}</strong> መሆኑን አረጋግጠው <strong>Add</strong> ይጫኑ።
                      </>
                    )}
                  </li>
                </ol>
              </div>
            ) : platform === 'android' ? (
              <div className="pwa-guide-body">
                <p>
                  {variant === 'admin'
                    ? `Install ${appName} on your Android Home Screen:`
                    : `${appName}ን በAndroid ስልክዎ መነሻ ስክሪን ላይ ለመጫን፡`}
                </p>
                <ol className="pwa-guide-steps">
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Tap the browser menu <span className="pwa-key-pill">⋮</span> in the top-right
                        corner of Chrome or Edge.
                      </>
                    ) : (
                      <>
                        በChrome ወይም Edge ላይ ከላይ በቀኝ ያለውን <span className="pwa-key-pill">⋮</span>{' '}
                        ምልክት ይጫኑ።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </>
                    ) : (
                      <>
                        <strong>Install app</strong> ወይም <strong>Add to Home screen</strong> የሚለውን
                        ይምረጡ።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Tap <strong>Install</strong> to save <strong>{appName}</strong>.
                      </>
                    ) : (
                      <>
                        <strong>{appName}</strong>ን ለመጫን <strong>Install</strong> ይጫኑ።
                      </>
                    )}
                  </li>
                </ol>
              </div>
            ) : (
              <div className="pwa-guide-body">
                <p>
                  {variant === 'admin'
                    ? `Install ${appName} as a desktop app on Windows or Mac:`
                    : `${appName}ን በኮምፒውተርዎ (Windows / Mac) ላይ እንደ App ለመጫን፡`}
                </p>
                <ol className="pwa-guide-steps">
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Open this page in <strong>Chrome</strong> or <strong>Microsoft Edge</strong>.
                      </>
                    ) : (
                      <>
                        ይህን ገጽ በ<strong>Chrome</strong> ወይም <strong>Microsoft Edge</strong> ይክፈቱ።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Click the <strong>Install</strong> icon in the right side of the address bar
                        (or open menu <span className="pwa-key-pill">⋮</span> →{' '}
                        <strong>Save and share</strong> → <strong>Install {appName}</strong>).
                      </>
                    ) : (
                      <>
                        ከላይ በአድራሻው መስመር ቀኝ ጫፍ ያለውን <strong>Install</strong> ምልክት ይጫኑ (ወይም{' '}
                        <span className="pwa-key-pill">⋮</span> → <strong>Install {appName}</strong>)።
                      </>
                    )}
                  </li>
                  <li>
                    {variant === 'admin' ? (
                      <>
                        Click <strong>Install</strong> to pin <strong>{appName}</strong> to your
                        Start Menu / Desktop.
                      </>
                    ) : (
                      <>
                        <strong>Install</strong>ን በመጫን <strong>{appName}</strong>ን በDesktop ላይ
                        ያስቀምጡ።
                      </>
                    )}
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              className="pwa-guide-done-btn"
              onClick={() => setGuideOpen(false)}
            >
              {variant === 'admin' ? 'Got it' : 'እሺ'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}