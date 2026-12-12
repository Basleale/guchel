'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

type Color = 'w' | 'b'
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'

type Piece = {
  type: PieceType
  color: Color
}

type Board = (Piece | null)[][]

type CastlingRights = {
  wK: boolean
  wQ: boolean
  bK: boolean
  bQ: boolean
}

type Square = { r: number; c: number }

type Move = {
  fromR: number
  fromC: number
  toR: number
  toC: number
  promotion?: 'q' | 'r' | 'b' | 'n'
  isCastle?: 'K' | 'Q'
  isEnPassant?: boolean
}

type GameSnapshot = {
  board: Board
  turn: Color
  castling: CastlingRights
  enPassant: Square | null
  lastMove: Move | null
  capturedByWhite: Piece[]
  capturedByBlack: Piece[]
}

const PIECE_GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

const CENTER_BONUS = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [5, 10, 18, 22, 22, 18, 10, 5],
  [5, 12, 22, 30, 30, 22, 12, 5],
  [5, 12, 22, 30, 30, 22, 12, 5],
  [5, 10, 18, 22, 22, 18, 10, 5],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
]

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

function createInitialBoard(): Board {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r']
  const board: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null))
  for (let c = 0; c < 8; c++) {
    board[0][c] = { type: backRank[c], color: 'b' }
    board[1][c] = { type: 'p', color: 'b' }
    board[6][c] = { type: 'p', color: 'w' }
    board[7][c] = { type: backRank[c], color: 'w' }
  }
  return board
}

function createInitialSnapshot(): GameSnapshot {
  return {
    board: createInitialBoard(),
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    lastMove: null,
    capturedByWhite: [],
    capturedByBlack: [],
  }
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8
}

function opponent(color: Color): Color {
  return color === 'w' ? 'b' : 'w'
}

function findKing(board: Board, color: Color): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (p && p.color === color && p.type === 'k') {
        return { r, c }
      }
    }
  }
  return null
}

function isSquareAttacked(board: Board, targetR: number, targetC: number, byColor: Color): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1
  for (const dc of [-1, 1]) {
    const pr = targetR + pawnDir
    const pc = targetC + dc
    if (inBounds(pr, pc)) {
      const p = board[pr][pc]
      if (p && p.color === byColor && p.type === 'p') return true
    }
  }

  // Knight attacks
  const knightSteps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ]
  for (const [dr, dc] of knightSteps) {
    const nr = targetR + dr
    const nc = targetC + dc
    if (inBounds(nr, nc)) {
      const p = board[nr][nc]
      if (p && p.color === byColor && p.type === 'n') return true
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const kr = targetR + dr
      const kc = targetC + dc
      if (inBounds(kr, kc)) {
        const p = board[kr][kc]
        if (p && p.color === byColor && p.type === 'k') return true
      }
    }
  }

  // Straight lines (rook / queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  for (const [dr, dc] of ortho) {
    let r = targetR + dr
    let c = targetC + dc
    while (inBounds(r, c)) {
      const p = board[r][c]
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true
        break
      }
      r += dr
      c += dc
    }
  }

  // Diagonals (bishop / queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  for (const [dr, dc] of diag) {
    let r = targetR + dr
    let c = targetC + dc
    while (inBounds(r, c)) {
      const p = board[r][c]
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true
        break
      }
      r += dr
      c += dc
    }
  }

  return false
}

function isInCheck(board: Board, color: Color): boolean {
  const king = findKing(board, color)
  if (!king) return false
  return isSquareAttacked(board, king.r, king.c, opponent(color))
}

function applyMoveToState(state: GameSnapshot, move: Move): GameSnapshot {
  const nextBoard = cloneBoard(state.board)
  const moving = nextBoard[move.fromR][move.fromC]
  if (!moving) return state

  const nextCastling: CastlingRights = { ...state.castling }
  let nextEnPassant: Square | null = null
  let captured: Piece | null = nextBoard[move.toR][move.toC]

  // En passant capture
  if (move.isEnPassant) {
    const capRow = moving.color === 'w' ? move.toR + 1 : move.toR - 1
    captured = nextBoard[capRow][move.toC]
    nextBoard[capRow][move.toC] = null
  }

  // Move piece
  nextBoard[move.fromR][move.fromC] = null
  nextBoard[move.toR][move.toC] = {
    type: move.promotion ?? moving.type,
    color: moving.color,
  }

  // Castling rook movement
  if (move.isCastle === 'K') {
    const rook = nextBoard[move.fromR][7]
    nextBoard[move.fromR][7] = null
    nextBoard[move.fromR][5] = rook
  } else if (move.isCastle === 'Q') {
    const rook = nextBoard[move.fromR][0]
    nextBoard[move.fromR][0] = null
    nextBoard[move.fromR][3] = rook
  }

  // Set en passant square on 2-step pawn advance
  if (moving.type === 'p' && Math.abs(move.toR - move.fromR) === 2) {
    nextEnPassant = { r: (move.fromR + move.toR) / 2, c: move.fromC }
  }

  // Update castling rights
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      nextCastling.wK = false
      nextCastling.wQ = false
    } else {
      nextCastling.bK = false
      nextCastling.bQ = false
    }
  }
  if (moving.type === 'r') {
    if (move.fromR === 7 && move.fromC === 0) nextCastling.wQ = false
    if (move.fromR === 7 && move.fromC === 7) nextCastling.wK = false
    if (move.fromR === 0 && move.fromC === 0) nextCastling.bQ = false
    if (move.fromR === 0 && move.fromC === 7) nextCastling.bK = false
  }
  if (captured && captured.type === 'r') {
    if (move.toR === 7 && move.toC === 0) nextCastling.wQ = false
    if (move.toR === 7 && move.toC === 7) nextCastling.wK = false
    if (move.toR === 0 && move.toC === 0) nextCastling.bQ = false
    if (move.toR === 0 && move.toC === 7) nextCastling.bK = false
  }

  const capturedByWhite = [...state.capturedByWhite]
  const capturedByBlack = [...state.capturedByBlack]
  if (captured) {
    if (moving.color === 'w') capturedByWhite.push(captured)
    else capturedByBlack.push(captured)
  }

  return {
    board: nextBoard,
    turn: opponent(state.turn),
    castling: nextCastling,
    enPassant: nextEnPassant,
    lastMove: move,
    capturedByWhite,
    capturedByBlack,
  }
}

function generatePseudoMovesForSquare(state: GameSnapshot, r: number, c: number): Move[] {
  const piece = state.board[r][c]
  if (!piece) return []
  const moves: Move[] = []
  const color = piece.color
  const enemy = opponent(color)

  if (piece.type === 'p') {
    const dir = color === 'w' ? -1 : 1
    const startRow = color === 'w' ? 6 : 1
    const promoRow = color === 'w' ? 0 : 7

    const oneR = r + dir
    if (inBounds(oneR, c) && !state.board[oneR][c]) {
      if (oneR === promoRow) {
        moves.push({ fromR: r, fromC: c, toR: oneR, toC: c, promotion: 'q' })
      } else {
        moves.push({ fromR: r, fromC: c, toR: oneR, toC: c })
        const twoR = r + dir * 2
        if (r === startRow && !state.board[twoR][c]) {
          moves.push({ fromR: r, fromC: c, toR: twoR, toC: c })
        }
      }
    }

    for (const dc of [-1, 1]) {
      const nc = c + dc
      if (!inBounds(oneR, nc)) continue
      const target = state.board[oneR][nc]
      if (target && target.color === enemy) {
        if (oneR === promoRow) {
          moves.push({ fromR: r, fromC: c, toR: oneR, toC: nc, promotion: 'q' })
        } else {
          moves.push({ fromR: r, fromC: c, toR: oneR, toC: nc })
        }
      } else if (state.enPassant && state.enPassant.r === oneR && state.enPassant.c === nc) {
        moves.push({ fromR: r, fromC: c, toR: oneR, toC: nc, isEnPassant: true })
      }
    }
    return moves
  }

  if (piece.type === 'n') {
    const steps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ]
    for (const [dr, dc] of steps) {
      const nr = r + dr
      const nc = c + dc
      if (!inBounds(nr, nc)) continue
      const target = state.board[nr][nc]
      if (!target || target.color === enemy) {
        moves.push({ fromR: r, fromC: c, toR: nr, toC: nc })
      }
    }
    return moves
  }

  if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
    const dirs: number[][] = []
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
    }
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr
      let nc = c + dc
      while (inBounds(nr, nc)) {
        const target = state.board[nr][nc]
        if (!target) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc })
        } else {
          if (target.color === enemy) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc })
          }
          break
        }
        nr += dr
        nc += dc
      }
    }
    return moves
  }

  if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (!inBounds(nr, nc)) continue
        const target = state.board[nr][nc]
        if (!target || target.color === enemy) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc })
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0
    if (r === homeRow && c === 4 && !isSquareAttacked(state.board, homeRow, 4, enemy)) {
      const canK = color === 'w' ? state.castling.wK : state.castling.bK
      const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ

      if (
        canK &&
        !state.board[homeRow][5] &&
        !state.board[homeRow][6] &&
        state.board[homeRow][7]?.type === 'r' &&
        state.board[homeRow][7]?.color === color &&
        !isSquareAttacked(state.board, homeRow, 5, enemy) &&
        !isSquareAttacked(state.board, homeRow, 6, enemy)
      ) {
        moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 6, isCastle: 'K' })
      }

      if (
        canQ &&
        !state.board[homeRow][1] &&
        !state.board[homeRow][2] &&
        !state.board[homeRow][3] &&
        state.board[homeRow][0]?.type === 'r' &&
        state.board[homeRow][0]?.color === color &&
        !isSquareAttacked(state.board, homeRow, 3, enemy) &&
        !isSquareAttacked(state.board, homeRow, 2, enemy)
      ) {
        moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 2, isCastle: 'Q' })
      }
    }
  }

  return moves
}

function getLegalMoves(state: GameSnapshot, color: Color): Move[] {
  const legal: Move[] = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c]
      if (!p || p.color !== color) continue
      const pseudo = generatePseudoMovesForSquare(state, r, c)
      for (const move of pseudo) {
        const next = applyMoveToState(state, move)
        if (!isInCheck(next.board, color)) {
          legal.push(move)
        }
      }
    }
  }
  return legal
}

function evaluateBoard(board: Board): number {
  let score = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      const base = PIECE_VALUES[p.type]
      let pos = 0
      if (p.type === 'p') {
        pos = (p.color === 'w' ? 6 - r : r - 1) * 12 + CENTER_BONUS[r][c] * 0.4
      } else if (p.type !== 'k') {
        pos = CENTER_BONUS[r][c]
      }
      const total = base + pos
      score += p.color === 'b' ? total : -total
    }
  }
  return score
}

function chooseBestAiMove(state: GameSnapshot): Move | null {
  const moves = getLegalMoves(state, 'b')
  if (moves.length === 0) return null

  // Order captures first for faster alpha-beta cutoffs
  const sorted = [...moves].sort((a, b) => {
    const capA = state.board[a.toR][a.toC] ? PIECE_VALUES[state.board[a.toR][a.toC]!.type] : 0
    const capB = state.board[b.toR][b.toC] ? PIECE_VALUES[state.board[b.toR][b.toC]!.type] : 0
    return capB - capA
  })

  function minimax(node: GameSnapshot, depth: number, alpha: number, beta: number, maximizing: boolean): number {
    const currentMoves = getLegalMoves(node, node.turn)
    if (currentMoves.length === 0) {
      if (isInCheck(node.board, node.turn)) {
        return maximizing ? -50000 - depth : 50000 + depth
      }
      return 0
    }
    if (depth === 0) return evaluateBoard(node.board)

    if (maximizing) {
      let best = -Infinity
      for (const m of currentMoves) {
        const val = minimax(applyMoveToState(node, m), depth - 1, alpha, beta, false)
        if (val > best) best = val
        if (best > alpha) alpha = best
        if (beta <= alpha) break
      }
      return best
    } else {
      let best = Infinity
      for (const m of currentMoves) {
        const val = minimax(applyMoveToState(node, m), depth - 1, alpha, beta, true)
        if (val < best) best = val
        if (best < beta) beta = best
        if (beta <= alpha) break
      }
      return best
    }
  }

  let bestScore = -Infinity
  let bestMoves: Move[] = []

  for (const move of sorted) {
    const next = applyMoveToState(state, move)
    const score = minimax(next, 1, -Infinity, Infinity, false)
    if (score > bestScore) {
      bestScore = score
      bestMoves = [move]
    } else if (score === bestScore) {
      bestMoves.push(move)
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? sorted[0]
}

export default function ChessGame() {
  const [mode, setMode] = useState<'ai' | 'pvp'>('ai')
  const [history, setHistory] = useState<GameSnapshot[]>(() => [createInitialSnapshot()])
  const [selected, setSelected] = useState<Square | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [pendingPromotion, setPendingPromotion] = useState<Move | null>(null)
  const [aiThinking, setAiThinking] = useState(false)

  const current = history[history.length - 1]
  const legalMoves = useMemo(() => getLegalMoves(current, current.turn), [current])
  const inCheck = useMemo(() => isInCheck(current.board, current.turn), [current])
  const kingSquare = useMemo(() => findKing(current.board, current.turn), [current])

  const statusText = useMemo(() => {
    if (legalMoves.length === 0) {
      if (inCheck) {
        return current.turn === 'w' ? 'Checkmate · Black Wins!' : 'Checkmate · White Wins!'
      }
      return 'Stalemate · Draw'
    }
    if (aiThinking) return 'Guchel AI is thinking...'
    const side = current.turn === 'w' ? 'White' : 'Black'
    return inCheck ? `${side} to move · CHECK!` : `${side} to move`
  }, [legalMoves.length, inCheck, current.turn, aiThinking])

  const isGameOver = legalMoves.length === 0

  const selectedMoves = useMemo(() => {
    if (!selected) return []
    return legalMoves.filter((m) => m.fromR === selected.r && m.fromC === selected.c)
  }, [legalMoves, selected])

  const commitMove = useCallback((move: Move) => {
    setHistory((prev) => {
      const latest = prev[prev.length - 1]
      return [...prev, applyMoveToState(latest, move)]
    })
    setSelected(null)
    setPendingPromotion(null)
  }, [])

  // Trigger AI turn when playing vs Computer as White
  useEffect(() => {
    if (mode !== 'ai' || current.turn !== 'b' || isGameOver || pendingPromotion) return
    setAiThinking(true)
    const timer = window.setTimeout(() => {
      const best = chooseBestAiMove(current)
      setAiThinking(false)
      if (best) commitMove(best)
    }, 340)
    return () => {
      window.clearTimeout(timer)
      setAiThinking(false)
    }
  }, [mode, current, isGameOver, pendingPromotion, commitMove])

  const handleSquareClick = (r: number, c: number) => {
    if (isGameOver || aiThinking || pendingPromotion) return
    if (mode === 'ai' && current.turn === 'b') return

    const clickedPiece = current.board[r][c]

    if (selected) {
      const matchingMove = selectedMoves.find((m) => m.toR === r && m.toC === c)
      if (matchingMove) {
        if (matchingMove.promotion) {
          setPendingPromotion(matchingMove)
          return
        }
        commitMove(matchingMove)
        return
      }
    }

    if (clickedPiece && clickedPiece.color === current.turn) {
      if (selected && selected.r === r && selected.c === c) {
        setSelected(null)
      } else {
        setSelected({ r, c })
      }
    } else {
      setSelected(null)
    }
  }

  const handleReset = (nextMode?: 'ai' | 'pvp') => {
    if (nextMode) setMode(nextMode)
    setHistory([createInitialSnapshot()])
    setSelected(null)
    setPendingPromotion(null)
    setAiThinking(false)
  }

  const handleUndo = () => {
    if (history.length <= 1 || aiThinking) return
    setPendingPromotion(null)
    setSelected(null)
    setHistory((prev) => {
      if (mode === 'ai' && prev[prev.length - 1].turn === 'w' && prev.length >= 3) {
        return prev.slice(0, -2)
      }
      return prev.slice(0, -1)
    })
  }

  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]

  return (
    <div className="chewata-game-shell">
      <div className="chewata-game-toolbar">
        <div className="chewata-pill-group" role="group" aria-label="Chess game mode">
          <button
            type="button"
            className={`chewata-pill${mode === 'ai' ? ' is-active' : ''}`}
            onClick={() => handleReset('ai')}
          >
            vs. Computer
          </button>
          <button
            type="button"
            className={`chewata-pill${mode === 'pvp' ? ' is-active' : ''}`}
            onClick={() => handleReset('pvp')}
          >
            2-Player Table
          </button>
        </div>

        <div className="chewata-toolbar-actions">
          <button
            type="button"
            className="chewata-btn"
            onClick={handleUndo}
            disabled={history.length <= 1 || aiThinking}
          >
            Undo
          </button>
          <button
            type="button"
            className="chewata-btn"
            onClick={() => setFlipped((f) => !f)}
          >
            Flip Board
          </button>
          <button
            type="button"
            className="chewata-btn is-primary"
            onClick={() => handleReset()}
          >
            New Game
          </button>
        </div>
      </div>

      <div className={`chess-status-bar${inCheck || isGameOver ? ' is-alert' : ''}`}>
        <span>{statusText}</span>
        <small>Move {Math.floor((history.length - 1) / 2) + 1}</small>
      </div>

      {pendingPromotion && (
        <div className="chess-promo-bar" role="dialog" aria-label="Promote pawn">
          <span>Promote pawn to:</span>
          <div className="chess-promo-choices">
            {(['q', 'r', 'b', 'n'] as const).map((type) => (
              <button
                key={type}
                type="button"
                className="chess-promo-btn"
                onClick={() => commitMove({ ...pendingPromotion, promotion: type })}
              >
                {PIECE_GLYPHS[current.turn][type]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="chess-captured-row" aria-label="Pieces captured by Black">
        <span className="chess-captured-label">Black captures:</span>
        <div className="chess-captured-pieces">
          {current.capturedByBlack.length === 0
            ? '—'
            : current.capturedByBlack.map((p, i) => (
                <span key={i} className="chess-piece is-white">
                  {PIECE_GLYPHS[p.color][p.type]}
                </span>
              ))}
        </div>
      </div>

      <div className="chess-board" role="grid" aria-label="Chess board">
        {rows.map((r) =>
          cols.map((c) => {
            const piece = current.board[r][c]
            const isLight = (r + c) % 2 === 0
            const isSelected = selected?.r === r && selected?.c === c
            const targetMove = selectedMoves.find((m) => m.toR === r && m.toC === c)
            const isLastMove =
              (current.lastMove?.fromR === r && current.lastMove?.fromC === c) ||
              (current.lastMove?.toR === r && current.lastMove?.toC === c)
            const isKingChecked = inCheck && kingSquare?.r === r && kingSquare?.c === c

            const showRank = c === cols[0]
            const showFile = r === rows[rows.length - 1]

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                role="gridcell"
                aria-label={`${FILES[c]}${8 - r}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                className={[
                  'chess-square',
                  isLight ? 'is-light' : 'is-dark',
                  isSelected ? 'is-selected' : '',
                  isLastMove ? 'is-last-move' : '',
                  isKingChecked ? 'is-check' : '',
                  targetMove ? (piece || targetMove.isEnPassant ? 'is-capture-target' : 'is-move-target') : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleSquareClick(r, c)}
              >
                {showRank && <span className="chess-coord-rank">{8 - r}</span>}
                {showFile && <span className="chess-coord-file">{FILES[c]}</span>}
                {piece && (
                  <span className={`chess-piece ${piece.color === 'w' ? 'is-white' : 'is-black'}`}>
                    {PIECE_GLYPHS[piece.color][piece.type]}
                  </span>
                )}
              </button>
            )
          })
        )}
      </div>

      <div className="chess-captured-row" aria-label="Pieces captured by White">
        <span className="chess-captured-label">White captures:</span>
        <div className="chess-captured-pieces">
          {current.capturedByWhite.length === 0
            ? '—'
            : current.capturedByWhite.map((p, i) => (
                <span key={i} className="chess-piece is-black">
                  {PIECE_GLYPHS[p.color][p.type]}
                </span>
              ))}
        </div>
      </div>
    </div>
  )
}