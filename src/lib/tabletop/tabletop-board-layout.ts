/*
 * Adapted from Excalidraw packages/element/src/align.ts
 * https://github.com/excalidraw/excalidraw/blob/0d0121807d4ba7ec50b87f70f2cfcb9dc8817a91/packages/element/src/align.ts
 * Original MIT notice:
 * MIT License
 * 
 * Copyright (c) 2020 Excalidraw
 * 
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * 
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Tadeon adaptation: fixed-size private investigation cards, immutable coordinates,
 * no dependency on Excalidraw's global scene, render environment or group state.
 */
export type BoardPoint = { x: number; y: number };
export const CARD_WIDTH = 136;
export const CARD_HEIGHT = 42;
export const BOARD_WIDTH = 640;
export const BOARD_HEIGHT = 1700;
export function defaultBoardPoint(index: number): BoardPoint {
  return { x: 12 + (index % 4) * 156, y: 12 + Math.floor(index / 4) * 80 };
}
export function clampBoardPoint(point: BoardPoint): BoardPoint {
  return {
    x: Math.max(0, Math.min(BOARD_WIDTH - CARD_WIDTH, Number.isFinite(point.x) ? point.x : 0)),
    y: Math.max(0, Math.min(BOARD_HEIGHT - CARD_HEIGHT, Number.isFinite(point.y) ? point.y : 0)),
  };
}
export function alignBoardPoints(
  points: readonly BoardPoint[],
  axis: "x" | "y",
  position: "start" | "center" | "end",
): BoardPoint[] {
  if (!points.length) return [];
  const extent = axis === "x" ? CARD_WIDTH : CARD_HEIGHT;
  const min = Math.min(...points.map((point) => point[axis]));
  const max = Math.max(...points.map((point) => point[axis] + extent));
  return points.map((point) => {
    const translation = position === "start" ? min - point[axis]
      : position === "end" ? max - (point[axis] + extent)
      : (min + max) / 2 - (point[axis] + point[axis] + extent) / 2;
    return clampBoardPoint({ ...point, [axis]: point[axis] + translation });
  });
}
