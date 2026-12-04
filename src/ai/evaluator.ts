import type { GameState, PieceType } from '../engine/types';

const PIECE_VALUES: Record<PieceType, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 0,
};

// Scores material in centipawns from White's perspective; does not detect game endings.
export function evaluatePosition(game: GameState): number {
  let score = 0;
  for (const piece of game.board) {
    if (piece) {
      const value = PIECE_VALUES[piece.type];
      score += piece.color === 'white' ? value : -value;
    }
  }
  return score;
}
