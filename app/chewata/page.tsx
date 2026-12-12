'use client'

import { useCallback, useEffect, useState } from 'react'
import ChessGame from '@/components/chewata/ChessGame'
import SolitaireGame from '@/components/chewata/SolitaireGame'

const GUCHEL_COORDS = { lat: 9.0107221, lng: 38.8529788 }
const LOUNGE_RADIUS_METERS = 10
const GUCHEL_MAPS_URL =
  'https://www.google.com/maps/place/Guchel+ma%E2%80%99ed/@9.0107274,38.8504039,755m/data=!3m2!1e3!4b1!4m6!3m5!1s0x164b9b004b6860c9:0x4249889eaf84c18f!8m2!3d9.0107221!4d38.8529788!16s%2Fg%2F11yltt14gy'

type GateState =
  | { status: 'checking' }
  | { status: 'allowed'; distanceMeters: number; accuracyMeters: number | null }
  | { status: 'outside'; distanceMeters: number; accuracyMeters: number | null }
  | { status: 'denied' }
  | { status: 'unsupported' }
  | { status: 'error'; message: string }

type GameId = 'chess' | 'solitaire'

const GAMES: { id: GameId; label: string; amharic: string; icon: string }[] = [
  { id: 'chess', label: 'Chess', amharic: 'ቼዝ', icon: '♔' },
  { id: 'solitaire', label: 'Solitaire', amharic: 'ሶሊቴር', icon: '♠' },
]

function getDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`
  }
  return `${(meters / 1000).toFixed(2)} km`
}

export default function ChewataPage() {
  const [gate, setGate] = useState<GateState>({ status: 'checking' })
  const [activeGame, setActiveGame] = useState<GameId>('chess')

  const verifyLocation = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGate({ status: 'unsupported' })
      return
    }

    setGate({ status: 'checking' })

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const distanceMeters = getDistanceMeters(
          position.coords.latitude,
          position.coords.longitude,
          GUCHEL_COORDS.lat,
          GUCHEL_COORDS.lng
        )
        const accuracyMeters = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : null

        if (distanceMeters <= LOUNGE_RADIUS_METERS) {
          setGate({ status: 'allowed', distanceMeters, accuracyMeters })
        } else {
          setGate({ status: 'outside', distanceMeters, accuracyMeters })
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGate({ status: 'denied' })
        } else {
          setGate({
            status: 'error',
            message:
              'Could not lock onto your GPS signal. Please make sure Location Services are turned on and try again.',
          })
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    )
  }, [])

  useEffect(() => {
    verifyLocation()
  }, [verifyLocation])

  if (gate.status === 'checking') {
    return (
      <main className="chewata-gate-wrap">
        <div className="chewata-gate-card">
          <img className="chewata-gate-logo" src="/Mlog.png" alt="ጉቸል ማዕድ" />
          <span className="chewata-eyebrow">GUCHEL MA&apos;ED · ጨዋታ</span>
          <h1>Checking Your Table...</h1>
          <p className="chewata-muted">
            ጉቸል ማዕድ ውስጥ መሆንዎን በማረጋገጥ ላይ ነን።
            <br />
            Verifying that you are within {LOUNGE_RADIUS_METERS} meters of Guchel Ma&apos;ed.
          </p>
          <div className="chewata-spinner" aria-hidden="true" />
        </div>
      </main>
    )
  }

  if (gate.status !== 'allowed') {
    return (
      <main className="chewata-gate-wrap">
        <div className="chewata-gate-card">
          <img className="chewata-gate-logo" src="/Mlog.png" alt="ጉቸል ማዕድ" />
          <span className="chewata-eyebrow">IN-HOUSE GAMES LOUNGE · ጨዋታ</span>

          {gate.status === 'outside' && (
            <>
              <h1>ወደ ጉቸል ማዕድ ይምጡና ይጫወቱ!</h1>
              <p className="chewata-lead">
                Come Visit Guchel Ma&apos;ed &amp; Unlock the Games Lounge
              </p>
              <p className="chewata-muted">
                የጨዋታ ክፍላችን ጉቸል ማዕድ ድረስ መጥተው ለሚታደሙ እንግዶቻችን ብቻ የተዘጋጀ ነው።
                ምግባችንን እየተመገቡ ቼዝ እና ሶሊቴር ለመጫወት ሰሚት ሳፋሪ ፍየል ቤት (ከዋና ጁስ ጀርባ)
                ይምጡና ይጎብኙን!
              </p>
              <div className="chewata-distance-pill">
                You are currently <strong>{formatDistance(gate.distanceMeters)}</strong> away
                (must be within {LOUNGE_RADIUS_METERS} m)
                {gate.accuracyMeters !== null && (
                  <span> · GPS accuracy ±{gate.accuracyMeters} m</span>
                )}
              </div>
            </>
          )}

          {gate.status === 'denied' && (
            <>
              <h1>Location Access Needed</h1>
              <p className="chewata-muted">
                የጉቸል ጨዋታ ክፍልን ለመክፈት ጉቸል ማዕድ ውስጥ መሆንዎን ማረጋገጥ አለብን።
                <br />
                Please allow Location permission in your browser settings, then tap Re-check
                Location while seated at Guchel Ma&apos;ed.
              </p>
            </>
          )}

          {gate.status === 'unsupported' && (
            <>
              <h1>GPS Not Supported</h1>
              <p className="chewata-muted">
                Your browser does not support Geolocation. Open this page on your phone&apos;s
                browser while visiting Guchel Ma&apos;ed to play.
              </p>
            </>
          )}

          {gate.status === 'error' && (
            <>
              <h1>GPS Signal Unavailable</h1>
              <p className="chewata-muted">{gate.message}</p>
            </>
          )}

          <div className="chewata-gate-actions">
            <a
              className="chewata-btn is-primary"
              href={GUCHEL_MAPS_URL}
              target="_blank"
              rel="noreferrer"
            >
              Get Directions to Guchel Ma&apos;ed ↗
            </a>
            <button type="button" className="chewata-btn" onClick={verifyLocation}>
              Re-check My Location
            </button>
            <a className="chewata-back-link" href="/">
              ← Back to Menu
            </a>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="chewata-container">
      <header className="chewata-topbar">
        <div className="chewata-topbar-left">
          <span className="chewata-eyebrow">GUCHEL MA&apos;ED · TABLE LOUNGE</span>
          <h1>የጉቸል ጨዋታዎች</h1>
        </div>

        <div className="chewata-topbar-right">
          <span className="chewata-verified-badge">
            ● At Guchel ({Math.round(gate.distanceMeters)}m)
          </span>
          <a className="chewata-btn" href="/">
            Menu ↗
          </a>
        </div>
      </header>

      <nav className="chewata-tabs" role="tablist" aria-label="Choose a game">
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            role="tab"
            aria-selected={activeGame === game.id}
            className={`chewata-tab${activeGame === game.id ? ' is-active' : ''}`}
            onClick={() => setActiveGame(game.id)}
          >
            <span className="chewata-tab-icon" aria-hidden="true">
              {game.icon}
            </span>
            <span>
              {game.label} · {game.amharic}
            </span>
          </button>
        ))}
      </nav>

      <section className="chewata-stage" aria-live="polite">
        {activeGame === 'chess' && <ChessGame />}
        {activeGame === 'solitaire' && <SolitaireGame />}
      </section>
    </main>
  )
}