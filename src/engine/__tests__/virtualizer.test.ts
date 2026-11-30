import { describe, expect, it } from 'vitest';
import { getVisibleWindow } from '../virtualizer';

describe('getVisibleWindow', () => {
  it('renders at most 5 cards (current ± 2) for a 5,000-card book', () => {
    const win = getVisibleWindow(2500, 5000, 800, 2);
    expect(win.startIndex).toBe(2498);
    expect(win.endIndex).toBe(2502);
    expect(win.endIndex - win.startIndex + 1).toBe(5);
    expect(win.topSpacerPx).toBe(2498 * 800);
    expect(win.bottomSpacerPx).toBe((5000 - 1 - 2502) * 800);
  });

  it('clamps cleanly at the beginning and end of a book', () => {
    const startWin = getVisibleWindow(0, 100, 700, 2);
    expect(startWin.startIndex).toBe(0);
    expect(startWin.endIndex).toBe(2);
    expect(startWin.topSpacerPx).toBe(0);

    const endWin = getVisibleWindow(99, 100, 700, 2);
    expect(endWin.startIndex).toBe(97);
    expect(endWin.endIndex).toBe(99);
    expect(endWin.bottomSpacerPx).toBe(0);
  });

  it('handles empty card lists safely', () => {
    const empty = getVisibleWindow(0, 0, 800, 2);
    expect(empty.endIndex).toBe(-1);
    expect(empty.topSpacerPx).toBe(0);
    expect(empty.bottomSpacerPx).toBe(0);
  });
});
