import { getPieceAt } from '../engine/pieces';
import { getLegalMoves } from '../engine/rules';
import type { GameState, Square } from '../engine/types';
import { renderBoard } from './boardView';

export function selectSquare(game: GameState, selected: Square | null, square: Square): Square | null {
  if (selected?.row === square.row && selected.col === square.col) return null;
  const piece = getPieceAt(game.board, square, 8);
  return piece?.color === game.activeColor ? square : null;
}

export function startBoard(container: HTMLElement, game: GameState): void {
  let selected: Square | null = null;
  const updateHighlights = renderBoard(container, game, square => {
    selected = selectSquare(game, selected, square);
    updateHighlights(selected, selected ? getLegalMoves(game, selected) : []);
  });
}
