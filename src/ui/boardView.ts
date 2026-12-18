import { getPieceAt } from '../engine/pieces';
import type { GameState, Piece, PieceType, Square } from '../engine/types';

const BOARD_SIZE = 8;
const FILES = 'abcdefgh';

const PIECE_SHAPES: Record<PieceType, string> = {
  king: 'M 29 6 H 35 V 12 H 41 V 18 H 35 V 23 C 42 18 49 23 48 30 L 43 45 H 47 L 51 51 V 57 H 13 V 51 L 17 45 H 21 L 16 30 C 15 23 22 18 29 23 V 18 H 23 V 12 H 29 Z',
  queen: 'M 12 16 L 20 24 L 25 12 L 32 22 L 39 12 L 44 24 L 52 16 L 46 43 H 18 Z M 18 43 H 46 L 50 50 V 57 H 14 V 50 Z',
  rook: 'M 15 8 H 23 V 15 H 28 V 8 H 36 V 15 H 41 V 8 H 49 V 23 L 44 28 V 44 H 47 L 51 50 V 57 H 13 V 50 L 17 44 H 20 V 28 L 15 23 Z',
  bishop: 'M 32 7 C 39 14 43 20 43 26 C 43 32 39 36 36 38 L 41 45 H 46 L 50 51 V 57 H 14 V 51 L 18 45 H 23 L 28 38 C 25 36 21 32 21 26 C 21 20 25 14 32 7 Z M 29 25 L 36 18',
  knight: 'M 19 45 C 20 36 24 30 31 25 L 26 23 L 20 28 L 13 27 L 12 22 L 21 11 L 22 6 L 28 10 C 41 9 47 19 47 31 V 45 L 51 51 V 57 H 13 V 51 Z M 23 18 H 24',
  pawn: 'M 32 7 C 38 7 42 12 42 18 C 42 22 40 25 37 27 L 41 43 H 45 L 50 50 V 57 H 14 V 50 L 19 43 H 23 L 27 27 C 24 25 22 22 22 18 C 22 12 26 7 32 7 Z',
};

function createPieceGraphic(piece: Piece): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const graphic = document.createElementNS(namespace, 'svg');
  graphic.setAttribute('viewBox', '0 0 64 64');
  graphic.setAttribute('class', `piece ${piece.color}`);
  graphic.setAttribute('aria-hidden', 'true');

  const shape = document.createElementNS(namespace, 'path');
  shape.setAttribute('d', PIECE_SHAPES[piece.type]);
  graphic.append(shape);
  return graphic;
}

function describeSquare(row: number, col: number, piece: Piece | null): string {
  const square = `${FILES[col]}${row + 1}`;
  return piece ? `${square}, ${piece.color} ${piece.type}` : `${square}, empty`;
}

export function renderBoard(
  container: HTMLElement,
  game: GameState,
  onSquareClick: (square: Square) => void,
): {
  updatePosition: (game: GameState) => void;
  updateHighlights: (selected: Square | null, destinations: Square[]) => void;
} {
  const board = document.createElement('table');
  board.className = 'board';
  board.setAttribute('aria-label', "Chess board, viewed from White's side");
  const buttons: Array<{ button: HTMLButtonElement; square: Square }> = [];

  const body = document.createElement('tbody');
  for (let row = BOARD_SIZE - 1; row >= 0; row--) {
    const boardRow = document.createElement('tr');
    for (let col = 0; col < BOARD_SIZE; col++) {
      const position = { row, col };
      const piece = getPieceAt(game.board, position, BOARD_SIZE);
      const square = document.createElement('td');
      square.className = (row + col) % 2 === 0 ? 'square dark' : 'square light';

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'square-button';
      const description = describeSquare(row, col, piece);
      button.setAttribute('aria-label', description);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => onSquareClick(position));

      if (piece) {
        button.append(createPieceGraphic(piece));
      }

      buttons.push({ button, square: position });
      square.append(button);
      boardRow.append(square);
    }
    body.append(boardRow);
  }
  board.append(body);
  container.replaceChildren(board);

  return {
    updatePosition(nextGame) {
      game = nextGame;
      for (const { button, square } of buttons) {
        const piece = getPieceAt(game.board, square, BOARD_SIZE);
        button.replaceChildren(...(piece ? [createPieceGraphic(piece)] : []));
      }
    },
    updateHighlights(selected, destinations) {
      for (const { button, square } of buttons) {
        const description = describeSquare(
          square.row, square.col, getPieceAt(game.board, square, BOARD_SIZE),
        );
        const isSelected = selected?.row === square.row && selected.col === square.col;
        const isDestination = destinations.some(to => to.row === square.row && to.col === square.col);
        button.classList.toggle('selected', isSelected);
        button.classList.toggle('destination', isDestination);
        button.setAttribute('aria-pressed', String(isSelected));
        button.setAttribute('aria-label', isDestination ? `${description}, legal destination` : description);
      }
    },
  };
}
