'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds'
type CardColor = 'red' | 'black'

type Card = {
  id: string
  suit: Suit
  rank: number // 1 (A) .. 13 (K)
  faceUp: boolean
}

type SolitaireState = {
  stock: Card[]
  waste: Card[]
  foundations: [Card[], Card[], Card[], Card[]]
  tableau: [Card[], Card[], Card[], Card[], Card[], Card[], Card[]]
  moves: number
  score: number
}

type Selection =
  | { source: 'waste' }
  | { source: 'foundation'; pileIndex: number }
  | { source: 'tableau'; pileIndex: number; cardIndex: number }

const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds']

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
}

function getSuitColor(suit: Suit): CardColor {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black'
}

function getRankLabel(rank: number): string {
  switch (rank) {
    case 1:
      return 'A'
    case 11:
      return 'J'
    case 12:
      return 'Q'
    case 13:
      return 'K'
    default:
      return String(rank)
  }
}

function cloneState(state: SolitaireState): SolitaireState {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: state.foundations.map((pile) => pile.map((c) => ({ ...c }))) as SolitaireState['foundations'],
    tableau: state.tableau.map((pile) => pile.map((c) => ({ ...c }))) as SolitaireState['tableau'],
    moves: state.moves,
    score: state.score,
  }
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = []
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        faceUp: false,
      })
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = deck[i]
    deck[i] = deck[j]
    deck[j] = temp
  }
  return deck
}

function createNewDeal(): SolitaireState {
  const deck = createShuffledDeck()
  const tableau: Card[][] = [[], [], [], [], [], [], []]
  let cursor = 0

  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[cursor++], faceUp: row === col }
      tableau[col].push(card)
    }
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }))

  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau: tableau as SolitaireState['tableau'],
    moves: 0,
    score: 0,
  }
}

function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 1
  const top = pile[pile.length - 1]
  return top.suit === card.suit && card.rank === top.rank + 1
}

function canPlaceOnTableau(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) return card.rank === 13
  const top = pile[pile.length - 1]
  if (!top.faceUp) return false
  return getSuitColor(top.suit) !== getSuitColor(card.suit) && top.rank === card.rank + 1
}

function findFoundationSlot(card: Card, foundations: SolitaireState['foundations']): number {
  for (let i = 0; i < 4; i++) {
    if (canPlaceOnFoundation(card, foundations[i])) return i
  }
  return -1
}

export default function SolitaireGame() {
  const [drawCount, setDrawCount] = useState<1 | 3>(1)
  const [history, setHistory] = useState<SolitaireState[]>([])
  const [selection, setSelection] = useState<Selection | null>(null)
  const [autoFinishing, setAutoFinishing] = useState(false)

  // Deal client-side to guarantee clean hydration
  useEffect(() => {
    setHistory([createNewDeal()])
  }, [])

  const state = history[history.length - 1] ?? null

  const isWon = useMemo(() => {
    if (!state) return false
    return state.foundations.every((pile) => pile.length === 13)
  }, [state])

  const canAutoFinish = useMemo(() => {
    if (!state || isWon) return false
    if (state.stock.length > 0 || state.waste.length > 0) return false
    return state.tableau.every((pile) => pile.every((card) => card.faceUp))
  }, [state, isWon])

  const commitState = useCallback((next: SolitaireState) => {
    setHistory((prev) => [...prev, next])
    setSelection(null)
  }, [])

  const handleNewGame = (nextDraw?: 1 | 3) => {
    if (nextDraw) setDrawCount(nextDraw)
    setAutoFinishing(false)
    setSelection(null)
    setHistory([createNewDeal()])
  }

  const handleUndo = () => {
    if (history.length <= 1) return
    setAutoFinishing(false)
    setSelection(null)
    setHistory((prev) => prev.slice(0, -1))
  }

  // Auto-finish animation loop once all tableau cards are revealed
  useEffect(() => {
    if (!autoFinishing || !state || isWon) {
      if (isWon && autoFinishing) setAutoFinishing(false)
      return
    }

    const timer = window.setTimeout(() => {
      const next = cloneState(state)
      let moved = false

      for (let col = 0; col < 7; col++) {
        const pile = next.tableau[col]
        if (pile.length === 0) continue
        const top = pile[pile.length - 1]
        const fIdx = findFoundationSlot(top, next.foundations)
        if (fIdx !== -1) {
          pile.pop()
          next.foundations[fIdx].push(top)
          next.moves += 1
          next.score += 10
          moved = true
          break
        }
      }

      if (moved) {
        commitState(next)
      } else {
        setAutoFinishing(false)
      }
    }, 95)

    return () => window.clearTimeout(timer)
  }, [autoFinishing, state, isWon, commitState])

  const handleStockClick = () => {
    if (!state || autoFinishing || isWon) return
    const next = cloneState(state)

    if (next.stock.length > 0) {
      const count = Math.min(drawCount, next.stock.length)
      for (let i = 0; i < count; i++) {
        const card = next.stock.pop()!
        card.faceUp = true
        next.waste.push(card)
      }
      next.moves += 1
      commitState(next)
    } else if (next.waste.length > 0) {
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }))
      next.waste = []
      next.moves += 1
      next.score = Math.max(0, next.score - 15)
      commitState(next)
    }
  }

  const tryAutoMoveToFoundation = (source: Selection): boolean => {
    if (!state) return false
    const next = cloneState(state)

    if (source.source === 'waste') {
      if (next.waste.length === 0) return false
      const card = next.waste[next.waste.length - 1]
      const fIdx = findFoundationSlot(card, next.foundations)
      if (fIdx === -1) return false
      next.waste.pop()
      next.foundations[fIdx].push(card)
      next.moves += 1
      next.score += 10
      commitState(next)
      return true
    }

    if (source.source === 'tableau') {
      const pile = next.tableau[source.pileIndex]
      if (source.cardIndex !== pile.length - 1) return false
      const card = pile[pile.length - 1]
      const fIdx = findFoundationSlot(card, next.foundations)
      if (fIdx === -1) return false
      pile.pop()
      if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
        pile[pile.length - 1].faceUp = true
        next.score += 5
      }
      next.foundations[fIdx].push(card)
      next.moves += 1
      next.score += 10
      commitState(next)
      return true
    }

    return false
  }

  const moveSelectedToFoundation = (targetFoundationIndex: number): boolean => {
    if (!state || !selection) return false
    const next = cloneState(state)
    const targetPile = next.foundations[targetFoundationIndex]

    if (selection.source === 'waste') {
      if (next.waste.length === 0) return false
      const card = next.waste[next.waste.length - 1]
      if (!canPlaceOnFoundation(card, targetPile)) return false
      next.waste.pop()
      targetPile.push(card)
      next.moves += 1
      next.score += 10
      commitState(next)
      return true
    }

    if (selection.source === 'tableau') {
      const sourcePile = next.tableau[selection.pileIndex]
      if (selection.cardIndex !== sourcePile.length - 1) return false
      const card = sourcePile[sourcePile.length - 1]
      if (!canPlaceOnFoundation(card, targetPile)) return false
      sourcePile.pop()
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        sourcePile[sourcePile.length - 1].faceUp = true
        next.score += 5
      }
      targetPile.push(card)
      next.moves += 1
      next.score += 10
      commitState(next)
      return true
    }

    return false
  }

  const moveSelectedToTableau = (targetColIndex: number): boolean => {
    if (!state || !selection) return false
    const next = cloneState(state)
    const targetPile = next.tableau[targetColIndex]

    if (selection.source === 'waste') {
      if (next.waste.length === 0) return false
      const card = next.waste[next.waste.length - 1]
      if (!canPlaceOnTableau(card, targetPile)) return false
      next.waste.pop()
      targetPile.push(card)
      next.moves += 1
      next.score += 5
      commitState(next)
      return true
    }

    if (selection.source === 'foundation') {
      const sourcePile = next.foundations[selection.pileIndex]
      if (sourcePile.length === 0) return false
      const card = sourcePile[sourcePile.length - 1]
      if (!canPlaceOnTableau(card, targetPile)) return false
      sourcePile.pop()
      targetPile.push(card)
      next.moves += 1
      next.score = Math.max(0, next.score - 10)
      commitState(next)
      return true
    }

    if (selection.source === 'tableau') {
      if (selection.pileIndex === targetColIndex) return false
      const sourcePile = next.tableau[selection.pileIndex]
      const movingStack = sourcePile.slice(selection.cardIndex)
      if (movingStack.length === 0 || !movingStack[0].faceUp) return false
      if (!canPlaceOnTableau(movingStack[0], targetPile)) return false

      sourcePile.splice(selection.cardIndex)
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        sourcePile[sourcePile.length - 1].faceUp = true
        next.score += 5
      }
      targetPile.push(...movingStack)
      next.moves += 1
      commitState(next)
      return true
    }

    return false
  }

  const handleWasteClick = () => {
    if (!state || autoFinishing || isWon || state.waste.length === 0) return
    if (selection?.source === 'waste') {
      if (!tryAutoMoveToFoundation({ source: 'waste' })) {
        setSelection(null)
      }
      return
    }
    setSelection({ source: 'waste' })
  }

  const handleFoundationClick = (fIdx: number) => {
    if (!state || autoFinishing || isWon) return
    if (selection) {
      if (selection.source === 'foundation' && selection.pileIndex === fIdx) {
        setSelection(null)
        return
      }
      if (moveSelectedToFoundation(fIdx)) return
    }

    if (state.foundations[fIdx].length > 0) {
      setSelection({ source: 'foundation', pileIndex: fIdx })
    } else {
      setSelection(null)
    }
  }

  const handleTableauPileClick = (colIdx: number) => {
    if (!state || autoFinishing || isWon) return
    if (selection && state.tableau[colIdx].length === 0) {
      moveSelectedToTableau(colIdx)
    }
  }

  const handleTableauCardClick = (
    event: React.MouseEvent,
    colIdx: number,
    cardIdx: number
  ) => {
    event.stopPropagation()
    if (!state || autoFinishing || isWon) return
    const pile = state.tableau[colIdx]
    const card = pile[cardIdx]
    if (!card || !card.faceUp) return

    if (selection) {
      // Tapping the same top card twice sends it straight to its foundation if legal
      if (
        selection.source === 'tableau' &&
        selection.pileIndex === colIdx &&
        selection.cardIndex === cardIdx
      ) {
        if (!tryAutoMoveToFoundation(selection)) {
          setSelection(null)
        }
        return
      }

      if (moveSelectedToTableau(colIdx)) return
    }

    setSelection({ source: 'tableau', pileIndex: colIdx, cardIndex: cardIdx })
  }

  if (!state) {
    return (
      <div className="chewata-game-shell">
        <p className="chewata-muted">Shuffling deck...</p>
      </div>
    )
  }

  const visibleWaste = drawCount === 3 ? state.waste.slice(-3) : state.waste.slice(-1)

  return (
    <div className="chewata-game-shell">
      <div className="chewata-game-toolbar">
        <div className="chewata-pill-group" role="group" aria-label="Solitaire draw mode">
          <button
            type="button"
            className={`chewata-pill${drawCount === 1 ? ' is-active' : ''}`}
            onClick={() => handleNewGame(1)}
          >
            Draw 1
          </button>
          <button
            type="button"
            className={`chewata-pill${drawCount === 3 ? ' is-active' : ''}`}
            onClick={() => handleNewGame(3)}
          >
            Draw 3
          </button>
        </div>

        <div className="chewata-toolbar-actions">
          {canAutoFinish && !autoFinishing && (
            <button
              type="button"
              className="chewata-btn is-primary"
              onClick={() => setAutoFinishing(true)}
            >
              Auto-Finish ✨
            </button>
          )}
          <button
            type="button"
            className="chewata-btn"
            onClick={handleUndo}
            disabled={history.length <= 1 || autoFinishing}
          >
            Undo
          </button>
          <button
            type="button"
            className="chewata-btn is-primary"
            onClick={() => handleNewGame()}
          >
            New Deal
          </button>
        </div>
      </div>

      <div className={`chess-status-bar${isWon ? ' is-alert' : ''}`}>
        <span>
          {isWon
            ? 'Victory! All 52 cards stacked!'
            : 'Tap a card to select, then tap its destination. Tap twice to send to Foundation.'}
        </span>
        <small>
          Score: {state.score} · Moves: {state.moves}
        </small>
      </div>

      <div className="sol-table">
        {/* Top Row: Stock + Waste on left, 4 Foundations on right */}
        <div className="sol-top-row">
          <div className="sol-stock-area">
            <button
              type="button"
              className={`sol-slot sol-stock${state.stock.length > 0 ? ' has-cards' : ''}`}
              onClick={handleStockClick}
              aria-label={state.stock.length > 0 ? `Draw from stock (${state.stock.length} left)` : 'Recycle waste'}
            >
              {state.stock.length > 0 ? (
                <div className="sol-card is-back">
                  <span className="sol-card-back-mark">ጉ</span>
                  <span className="sol-stock-count">{state.stock.length}</span>
                </div>
              ) : (
                <span className="sol-slot-icon">↻</span>
              )}
            </button>

            <div className="sol-waste-area">
              {visibleWaste.length === 0 ? (
                <div className="sol-slot" aria-hidden="true" />
              ) : (
                visibleWaste.map((card, idx) => {
                  const isTop = idx === visibleWaste.length - 1
                  const isSelected = isTop && selection?.source === 'waste'
                  const color = getSuitColor(card.suit)
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={`sol-card is-front is-${color}${isSelected ? ' is-selected' : ''}`}
                      style={{ left: `${idx * 16}px` }}
                      onClick={isTop ? handleWasteClick : undefined}
                      onDoubleClick={
                        isTop ? () => tryAutoMoveToFoundation({ source: 'waste' }) : undefined
                      }
                      disabled={!isTop}
                      aria-label={`${getRankLabel(card.rank)} of ${card.suit}`}
                    >
                      <span className="sol-corner">
                        <b>{getRankLabel(card.rank)}</b>
                        <i>{SUIT_SYMBOL[card.suit]}</i>
                      </span>
                      <span className="sol-center-suit">{SUIT_SYMBOL[card.suit]}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="sol-foundations">
            {state.foundations.map((pile, fIdx) => {
              const top = pile[pile.length - 1]
              const isSelected =
                selection?.source === 'foundation' && selection.pileIndex === fIdx
              return (
                <button
                  key={fIdx}
                  type="button"
                  className={`sol-slot sol-foundation${isSelected ? ' is-selected' : ''}`}
                  onClick={() => handleFoundationClick(fIdx)}
                  aria-label={`Foundation pile ${fIdx + 1}`}
                >
                  {top ? (
                    <div
                      className={`sol-card is-front is-${getSuitColor(top.suit)}${isSelected ? ' is-selected' : ''}`}
                    >
                      <span className="sol-corner">
                        <b>{getRankLabel(top.rank)}</b>
                        <i>{SUIT_SYMBOL[top.suit]}</i>
                      </span>
                      <span className="sol-center-suit">{SUIT_SYMBOL[top.suit]}</span>
                    </div>
                  ) : (
                    <span className="sol-slot-icon">A</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Bottom Row: 7 Tableau Columns */}
        <div className="sol-tableau">
          {state.tableau.map((pile, colIdx) => {
            let yOffset = 0
            return (
              <div
                key={colIdx}
                className="sol-column"
                onClick={() => handleTableauPileClick(colIdx)}
              >
                {pile.length === 0 ? (
                  <div className="sol-slot sol-empty-col">K</div>
                ) : (
                  pile.map((card, cardIdx) => {
                    const topPx = yOffset
                    yOffset += card.faceUp ? 26 : 11
                    const isSelected =
                      selection?.source === 'tableau' &&
                      selection.pileIndex === colIdx &&
                      cardIdx >= selection.cardIndex
                    const color = getSuitColor(card.suit)

                    if (!card.faceUp) {
                      return (
                        <div
                          key={card.id}
                          className="sol-card is-back is-stacked"
                          style={{ top: `${topPx}px` }}
                          aria-hidden="true"
                        >
                          <span className="sol-card-back-mark">ጉ</span>
                        </div>
                      )
                    }

                    return (
                      <button
                        key={card.id}
                        type="button"
                        className={`sol-card is-front is-stacked is-${color}${isSelected ? ' is-selected' : ''}`}
                        style={{ top: `${topPx}px` }}
                        onClick={(e) => handleTableauCardClick(e, colIdx, cardIdx)}
                        onDoubleClick={() =>
                          tryAutoMoveToFoundation({
                            source: 'tableau',
                            pileIndex: colIdx,
                            cardIndex: cardIdx,
                          })
                        }
                        aria-label={`${getRankLabel(card.rank)} of ${card.suit}`}
                      >
                        <span className="sol-corner">
                          <b>{getRankLabel(card.rank)}</b>
                          <i>{SUIT_SYMBOL[card.suit]}</i>
                        </span>
                        <span className="sol-center-suit">{SUIT_SYMBOL[card.suit]}</span>
                      </button>
                    )
                  })
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}