import { describe, expect, it } from 'vitest';
import { evaluatePosition } from '../../src/ai/evaluator';
import { createInitialGame, updateGame } from '../../src/engine/game';
import { parseFen } from '../../src/engine/notation';

describe('evaluatePosition', () => {
  it('scores the starting position equally regardless of whose turn it is', () => {
    const game = createInitialGame();
    expect(evaluatePosition(game)).toBe(0);
    expect(evaluatePosition({ ...game, activeColor: 'black' })).toBe(0);
  });

  it('scores a material advantage from White\'s perspective for either color', () => {
    const whiteAdvantage = parseFen('4k3/8/8/8/8/8/8/Q3K3 w - - 0 1');
    const blackAdvantage = parseFen('q3k3/8/8/8/8/8/8/4K3 b - - 0 1');
    expect(evaluatePosition(whiteAdvantage)).toBe(900);
    expect(evaluatePosition(blackAdvantage)).toBe(-900);
  });

  it('reflects captures without changing the original position', () => {
    const game = parseFen('4k3/8/8/8/3r4/8/3R4/4K3 w - - 0 1');
    const next = updateGame(game, { from: { row: 1, col: 3 }, to: { row: 3, col: 3 } });
    expect(evaluatePosition(game)).toBe(0);
    expect(evaluatePosition(next)).toBe(500);
  });

  it('scores the promoted piece instead of the original pawn', () => {
    const game = parseFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    const next = updateGame(game, {
      from: { row: 6, col: 0 }, to: { row: 7, col: 0 }, promotion: 'knight',
    });
    expect(evaluatePosition(game)).toBe(100);
    expect(evaluatePosition(next)).toBe(320);
  });
});
