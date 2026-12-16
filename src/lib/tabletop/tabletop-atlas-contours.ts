/*
 * Adapted from Azgaar's Fantasy Map Generator, src/renderers/heightmap/heightmap-contours.ts
 * https://github.com/Azgaar/Fantasy-Map-Generator/blob/65c74ff299b54c144b6aa0b4d66ac37285fd8abc/src/renderers/heightmap/heightmap-contours.ts
 * Original license:
 * MIT License
 * 
 * Copyright 2017-2024 Max Haniyeu (Azgaar), azgaar.fmg@yandex.com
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
 * You can produce, without restrictions, any derivative works from the original
 * software and even reap commercial benefits from the sale of the secondary product.
 * The derivates include created maps, map images, screenshots, videos, and other materials.
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 * Adaptation: remove dependencies on d3 and global map state, accept rectangular
 * lattice from the Tadeon atlas, render polylines through existing UI and PNG exporter.
 */
type Point = [number, number];
interface Crossing {
  point: Point;
  neighbors: string[];
}
export interface HeightContourChain {
  height: number;
  closed: boolean;
  points: Point[];
}
export function smoothContourHeights(heights: ArrayLike<number>, neighbors: number[][]): Float64Array {
  return Float64Array.from(heights, (height, i) => {
    const adjacent = neighbors[i];
    if (!adjacent.length) return height;
    const mean = adjacent.reduce((sum, cell) => sum + heights[cell], 0) / adjacent.length;
    return (height + mean) / 2;
  });
}


export function getHeightContourChains(
  points: Point[],
  heights: ArrayLike<number>,
  triangles: number[][],
  thresholds: number[]
): HeightContourChain[] {
  return thresholds.flatMap(height => {
    const crossings = new Map<string, Crossing>();
    for (const triangle of triangles) {
      const above = heights[triangle[0]] >= height;
      if (above === (heights[triangle[1]] >= height) && above === (heights[triangle[2]] >= height)) continue;
      const edges: string[] = [];
      for (let i = 0; i < 3; i++) {
        const a = triangle[i];
        const b = triangle[(i + 1) % 3];
        if ((heights[a] >= height) === (heights[b] >= height)) continue;
        const key = a < b ? `${a}:${b}` : `${b}:${a}`;
        if (!crossings.has(key)) {
          const ratio = (height - heights[a]) / (heights[b] - heights[a]);
          const point: Point = [
            points[a][0] + (points[b][0] - points[a][0]) * ratio,
            points[a][1] + (points[b][1] - points[a][1]) * ratio
          ];
          crossings.set(key, { point, neighbors: [] });
        }
        edges.push(key);
      }
      if (edges.length !== 2) continue;
      crossings.get(edges[0])!.neighbors.push(edges[1]);
      crossings.get(edges[1])!.neighbors.push(edges[0]);
    }

    const visited = new Set<string>();
    const chains: HeightContourChain[] = [];
    function trace(start: string): void {
      const chain: Point[] = [];
      let current: string | undefined = start;
      let closed = false;
      while (current !== undefined && !visited.has(current)) {
        visited.add(current);
        const crossing: Crossing = crossings.get(current)!;
        chain.push(crossing.point);
        const next: string | undefined = crossing.neighbors.find(key => !visited.has(key));
        closed = next === undefined && chain.length > 2 && crossing.neighbors.includes(start);
        current = next;
      }
      if (chain.length >= 2) chains.push({ height, closed, points: chain });
    }

    // Start open chains at their endpoints; otherwise a midpoint would split them in two.
    for (const [key, crossing] of crossings) {
      if (crossing.neighbors.length === 1 && !visited.has(key)) trace(key);
    }
    for (const key of crossings.keys()) {
      if (!visited.has(key)) trace(key);
    }
    return chains;
  });
}

export function atlasContourChains(width: number, height: number, heights: ArrayLike<number>, thresholds: number[]) {
  if (width < 2 || height < 2 || width * height !== heights.length) return [];
  const points: Point[] = [];
  const neighbors: number[][] = [];
  const triangles: number[][] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    points.push([x + 0.5, y + 0.5]);
    neighbors.push([...(x > 0 ? [i - 1] : []), ...(x < width - 1 ? [i + 1] : []), ...(y > 0 ? [i - width] : []), ...(y < height - 1 ? [i + width] : [])]);
    if (x < width - 1 && y < height - 1) triangles.push([i, i + 1, i + width], [i + 1, i + width + 1, i + width]);
  }
  return getHeightContourChains(points, smoothContourHeights(heights, neighbors), triangles, thresholds);
}
