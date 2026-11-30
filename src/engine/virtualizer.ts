export interface VirtualWindow {
  startIndex: number;
  endIndex: number;
  topSpacerPx: number;
  bottomSpacerPx: number;
}

/**
 * Computes a lightweight DOM window (`activeIndex ± overscan`) so large books
 * (3,000-10,000+ cards) only mount ~5 cards at a time while preserving full scroll height.
 */
export function getVisibleWindow(
  activeIndex: number,
  totalCount: number,
  cardHeightPx: number,
  overscan = 2,
): VirtualWindow {
  if (totalCount <= 0 || cardHeightPx <= 0) {
    return {
      startIndex: 0,
      endIndex: -1,
      topSpacerPx: 0,
      bottomSpacerPx: 0,
    };
  }

  const clamped = Math.max(0, Math.min(activeIndex, totalCount - 1));
  const startIndex = Math.max(0, clamped - overscan);
  const endIndex = Math.min(totalCount - 1, clamped + overscan);

  return {
    startIndex,
    endIndex,
    topSpacerPx: startIndex * cardHeightPx,
    bottomSpacerPx: (totalCount - 1 - endIndex) * cardHeightPx,
  };
}
