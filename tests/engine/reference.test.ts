import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { createInitialGame, undoMove, updateGame } from '../../src/engine/game';
import { formatFen, parseFen } from '../../src/engine/notation';
import { getPieceAt } from '../../src/engine/pieces';
import {
  canClaimFiftyMoveRule, canClaimThreefoldRepetition, getAllLegalMoves, isCheckmate,
  isFivefoldRepetition, isInCheck, isSeventyFiveMoveRule, isStalemate,
} from '../../src/engine/rules';
import type { GameState, Move, Square } from '../../src/engine/types';

const promotionLetters = { queen: 'q', rook: 'r', bishop: 'b', knight: 'n' } as const;

function squareName(square: Square): string {
  return `${'abcdefgh'[square.col]}${square.row + 1}`;
}

function moveKey(move: Move): string {
  return squareName(move.from) + squareName(move.to)
    + (move.promotion ? promotionLetters[move.promotion] : '');
}

// chess.js omits uncapturable en passant targets; the engine's FEN retains them.
function comparableFen(game: GameState, moves: Move[]): string {
  const fields = formatFen(game).split(' ');
  const legalEnPassant = moves.some(move =>
    getPieceAt(game.board, move.from, 8)?.type === 'pawn'
    && move.from.col !== move.to.col
    && !getPieceAt(game.board, move.to, 8));
  if (!legalEnPassant) fields[3] = '-';
  return fields.join(' ');
}

function comparePosition(game: GameState, reference: Chess): Move[] {
  const fen = formatFen(game);
  const moves = getAllLegalMoves(game);
  expect(comparableFen(game, moves), `FEN at ${fen}`).toBe(reference.fen());
  const actual = moves.map(moveKey).sort();
  const expected = reference.moves({ verbose: true })
    .map(move => move.from + move.to + (move.promotion ?? '')).sort();
  expect(actual, `Legal moves at ${fen}`).toEqual(expected);
  expect(isInCheck(game, game.activeColor), `Check at ${fen}`).toBe(reference.isCheck());
  expect(isCheckmate(game), `Checkmate at ${fen}`).toBe(reference.isCheckmate());
  expect(isStalemate(game), `Stalemate at ${fen}`).toBe(reference.isStalemate());
  return moves;
}

describe('comparison with chess.js', () => {
  it.each([
    ['castling', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'],
    ['black castling', 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'],
    ['legal en passant', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'],
    ['pinned en passant', '7k/8/8/K2Pp2r/8/8/8/8 w - e6 0 1'],
    ['white promotion', '1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1'],
    ['black promotion', '4k3/8/8/8/8/8/p7/1R2K3 b - - 0 1'],
    ['checkmate', '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'],
    ['stalemate', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'],
    ['check with escape', '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1'],
  ])('matches every legal move and resulting position for %s', (_name, fen) => {
    const game = parseFen(fen);
    const reference = new Chess(fen);
    const moves = comparePosition(game, reference);
    for (const move of moves) {
      const before = reference.fen({ forceEnpassantSquare: true });
      const played = reference.move({
        from: squareName(move.from), to: squareName(move.to),
        promotion: move.promotion ? promotionLetters[move.promotion] : undefined,
      });
      const next = updateGame(game, move);
      expect(next.enPassantTarget).toEqual(played.flags.includes('b')
        ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
        : null);
      expect(comparableFen(next, getAllLegalMoves(next)), `${fen}: ${moveKey(move)}`)
        .toBe(reference.fen());
      expect(undoMove(next)).toEqual(game);
      reference.undo();
      expect(reference.fen({ forceEnpassantSquare: true })).toBe(before);
    }
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'matches moves, positions, and endings throughout deterministic game %i',
    seed => {
      let state = seed;
      let game = createInitialGame();
      const reference = new Chess();
      for (let ply = 0; ply < 100; ply++) {
        const moves = comparePosition(game, reference);
        if (!isCheckmate(game) && !isStalemate(game)
          && !isFivefoldRepetition(game) && !isSeventyFiveMoveRule(game)) {
          expect(canClaimThreefoldRepetition(game)).toBe(reference.isThreefoldRepetition());
          expect(canClaimFiftyMoveRule(game)).toBe(reference.isDrawByFiftyMoves());
        }
        if (moves.length === 0 || isFivefoldRepetition(game) || isSeventyFiveMoveRule(game)) break;
        const sorted = [...moves].sort((a, b) => moveKey(a).localeCompare(moveKey(b)));
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        const move = sorted[state % sorted.length];
        const played = reference.move({
          from: squareName(move.from), to: squareName(move.to),
          promotion: move.promotion ? promotionLetters[move.promotion] : undefined,
        });
        const previous = game;
        game = updateGame(game, move);
        expect(game.enPassantTarget).toEqual(played.flags.includes('b')
          ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
          : null);
        expect(undoMove(game)).toEqual(previous);
      }
    },
    30000,
  );

  it('matches threefold repetition through two full knight cycles', () => {
    let game = createInitialGame();
    const reference = new Chess();
    for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) {
      const played = reference.move(san);
      const move = getAllLegalMoves(game)
        .find(candidate => moveKey(candidate) === played.from + played.to);
      expect(move).toBeDefined();
      if (!move) throw new Error(`Missing reference move ${san}`);
      game = updateGame(game, move);
      expect(canClaimThreefoldRepetition(game)).toBe(reference.isThreefoldRepetition());
    }
  });

  it.each([0, 99, 100, 149])('matches fifty-move eligibility at halfmove %i', clock => {
    const fen = `4k3/8/8/8/8/8/8/R3K3 w - - ${clock} 50`;
    const game = parseFen(fen);
    const reference = new Chess(fen);
    comparePosition(game, reference);
    expect(canClaimFiftyMoveRule(game)).toBe(reference.isDrawByFiftyMoves());
  });
});
