import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialGame } from '../../src/engine/game';
import { parseFen } from '../../src/engine/notation';
import { getPieceAt } from '../../src/engine/pieces';
import type { GameState, Square } from '../../src/engine/types';
import { renderBoard } from '../../src/ui/boardView';
import { selectSquare, startBoard } from '../../src/ui/controller';

vi.mock('../../src/ui/boardView', () => ({ renderBoard: vi.fn() }));

describe('selectSquare', () => {
  const game = createInitialGame();
  const pawn = { row: 1, col: 4 };

  it('selects an active piece and switches to another', () => {
    expect(selectSquare(game, null, pawn)).toEqual(pawn);
    expect(selectSquare(game, pawn, { row: 0, col: 1 })).toEqual({ row: 0, col: 1 });
  });

  class TestElement {
    className = '';
    id = '';
    textContent: string | null = '';
    type = '';
    children: TestElement[] = [];
    listeners = new Map<string, () => void>();
    open = false;

    setAttribute(): void {}
    append(...children: TestElement[]): void { this.children.push(...children); }
    addEventListener(event: string, handler: () => void): void { this.listeners.set(event, handler); }
    showModal(): void { this.open = true; }
    close(): void { this.open = false; this.listeners.get('close')?.(); }
    remove(): void {}
    click(): void { this.listeners.get('click')?.(); }
  }

  describe('playing moves', () => {
    let container: TestElement;
    let clickSquare: (square: Square) => void;
    let updatePosition: ReturnType<typeof vi.fn>;
    let updateHighlights: ReturnType<typeof vi.fn>;

    function start(game: GameState): void {
      startBoard(container as unknown as HTMLElement, game);
      clickSquare = vi.mocked(renderBoard).mock.calls[0][2];
    }

    function play(from: Square, to: Square): void {
      clickSquare(from);
      clickSquare(to);
    }

    beforeEach(() => {
      container = new TestElement();
      updatePosition = vi.fn();
      updateHighlights = vi.fn();
      vi.mocked(renderBoard).mockReturnValue({ updatePosition, updateHighlights });
      vi.stubGlobal('document', { createElement: () => new TestElement() });
    });

    afterEach(() => {
      vi.clearAllMocks();
      vi.unstubAllGlobals();
    });

    it('plays a legal move, switches turns, and ignores an illegal destination', () => {
      start(createInitialGame());
      play({ row: 1, col: 4 }, { row: 4, col: 4 });
      expect(updatePosition).not.toHaveBeenCalled();
      play({ row: 1, col: 4 }, { row: 3, col: 4 });
      const game = updatePosition.mock.lastCall?.[0] as GameState;
      expect(getPieceAt(game.board, { row: 3, col: 4 }, 8)).toEqual({ color: 'white', type: 'pawn' });
      expect(game.activeColor).toBe('black');
      expect(container.children[0].textContent).toBe('Black to move.');
    });

    it.each([
      ['4k3/8/8/8/8/8/8/4K2R w K - 0 1',
        { row: 0, col: 4 }, { row: 0, col: 6 },
        { row: 0, col: 5 }, { color: 'white', type: 'rook' }],
      ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        { row: 4, col: 4 }, { row: 5, col: 3 },
        { row: 4, col: 3 }, null],
    ])('applies special-move metadata for %s', (fen, from, to, checkedSquare, expectedPiece) => {
      start(parseFen(fen));
      play(from, to);
      const game = updatePosition.mock.lastCall?.[0] as GameState;
      expect(getPieceAt(game.board, checkedSquare, 8)).toEqual(expectedPiece);
    });

    it('waits for a promotion choice and allows cancellation and underpromotion', () => {
      start(parseFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'));
      play({ row: 6, col: 0 }, { row: 7, col: 0 });
      const dialog = container.children[1];
      expect(dialog.open).toBe(true);
      expect(updatePosition).not.toHaveBeenCalled();
      dialog.children.find(child => child.textContent === 'Cancel')?.click();
      expect(updatePosition).not.toHaveBeenCalled();

      clickSquare({ row: 7, col: 0 });
      container.children[2].children.find(child => child.textContent === 'Knight')?.click();
      const game = updatePosition.mock.lastCall?.[0] as GameState;
      expect(getPieceAt(game.board, { row: 7, col: 0 }, 8)).toEqual({ color: 'white', type: 'knight' });
    });

    it('prevents further play after an automatic draw', () => {
      start(parseFen('4k3/8/8/8/8/8/8/R3K3 w - - 150 76'));
      expect(container.children[0].textContent).toBe('Draw by the seventy-five-move rule.');
      play({ row: 0, col: 0 }, { row: 1, col: 0 });
      expect(updatePosition).not.toHaveBeenCalled();
      expect(updateHighlights).not.toHaveBeenCalled();
    });
  });

  it('clears selection when clicking the same square, an empty square, or an opposing piece', () => {
    expect(selectSquare(game, pawn, pawn)).toBeNull();
    expect(selectSquare(game, pawn, { row: 2, col: 4 })).toBeNull();
    expect(selectSquare(game, pawn, { row: 6, col: 4 })).toBeNull();
  });
});
