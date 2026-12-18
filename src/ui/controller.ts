import { updateGame } from '../engine/game';
import { getPieceAt } from '../engine/pieces';
import { getAllLegalMoves, isFivefoldRepetition, isInCheck, isSeventyFiveMoveRule } from '../engine/rules';
import type { GameState, Move, Square } from '../engine/types';
import { renderBoard } from './boardView';

function sameSquare(first: Square, second: Square): boolean {
  return first.row === second.row && first.col === second.col;
}

export function selectSquare(game: GameState, selected: Square | null, square: Square): Square | null {
  if (selected && sameSquare(selected, square)) return null;
  const piece = getPieceAt(game.board, square, 8);
  return piece?.color === game.activeColor ? square : null;
}

function choosePromotion(container: HTMLElement, moves: Move[], onChoice: (move: Move) => void): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'promotion-dialog';
  dialog.setAttribute('aria-labelledby', 'promotion-title');
  const title = document.createElement('h2');
  title.id = 'promotion-title';
  title.textContent = 'Choose a promotion';
  dialog.append(title);

  for (const move of moves) {
    if (!move.promotion) throw new Error('Expected promotion moves');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = move.promotion[0].toUpperCase() + move.promotion.slice(1);
    button.addEventListener('click', () => {
      dialog.close();
      onChoice(move);
    });
    dialog.append(button);
  }
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => dialog.close());
  dialog.append(cancel);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => dialog.remove());
  container.append(dialog);
  dialog.showModal();
}

export function startBoard(container: HTMLElement, game: GameState): void {
  let selected: Square | null = null;
  let legalMoves = getAllLegalMoves(game);
  let gameOver = false;
  const view = renderBoard(container, game, square => {
    if (gameOver) return;
    const source = selected;
    const candidates = source
      ? legalMoves.filter(move => sameSquare(move.from, source) && sameSquare(move.to, square))
      : [];
    if (candidates.length > 0) {
      if (candidates[0].promotion) {
        choosePromotion(container, candidates, playMove);
      } else {
        playMove(candidates[0]);
      }
      return;
    }

    selected = selectSquare(game, selected, square);
    const nextSelection = selected;
    const destinations = nextSelection
      ? legalMoves.filter(move => sameSquare(move.from, nextSelection)).map(move => move.to)
      : [];
    view.updateHighlights(selected, destinations);
  });

  const status = document.createElement('p');
  status.className = 'game-status';
  status.setAttribute('aria-live', 'polite');
  container.append(status);

  function updateStatus(): void {
    if (legalMoves.length === 0) {
      const checked = isInCheck(game, game.activeColor);
      status.textContent = checked
        ? `Checkmate. ${game.activeColor === 'white' ? 'Black' : 'White'} wins.`
        : 'Draw by stalemate.';
      gameOver = true;
    } else if (isFivefoldRepetition(game)) {
      status.textContent = 'Draw by fivefold repetition.';
      gameOver = true;
    } else if (isSeventyFiveMoveRule(game)) {
      status.textContent = 'Draw by the seventy-five-move rule.';
      gameOver = true;
    } else {
      const color = game.activeColor === 'white' ? 'White' : 'Black';
      status.textContent = `${color} to move${isInCheck(game, game.activeColor) ? ' (check)' : ''}.`;
      gameOver = false;
    }
  }

  function playMove(move: Move): void {
    game = updateGame(game, move);
    legalMoves = getAllLegalMoves(game);
    selected = null;
    view.updatePosition(game);
    view.updateHighlights(null, []);
    updateStatus();
  }

  updateStatus();
}
