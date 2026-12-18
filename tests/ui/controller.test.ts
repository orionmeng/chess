import { describe, expect, it } from 'vitest';
import { createInitialGame } from '../../src/engine/game';
import { selectSquare } from '../../src/ui/controller';

describe('selectSquare', () => {
  const game = createInitialGame();
  const pawn = { row: 1, col: 4 };

  it('selects an active piece and switches to another', () => {
    expect(selectSquare(game, null, pawn)).toEqual(pawn);
    expect(selectSquare(game, pawn, { row: 0, col: 1 })).toEqual({ row: 0, col: 1 });
  });

  it('clears selection when clicking the same square, an empty square, or an opposing piece', () => {
    expect(selectSquare(game, pawn, pawn)).toBeNull();
    expect(selectSquare(game, pawn, { row: 2, col: 4 })).toBeNull();
    expect(selectSquare(game, pawn, { row: 6, col: 4 })).toBeNull();
  });
});
