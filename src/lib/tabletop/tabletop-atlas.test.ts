import { describe, expect, it } from "vitest";
import { ATLAS_HEIGHT, ATLAS_WIDTH, createAtlas } from "./tabletop-atlas";
import { alignBoardPoints, BOARD_HEIGHT, BOARD_WIDTH, CARD_HEIGHT, CARD_WIDTH, clampBoardPoint, defaultBoardPoint } from "./tabletop-board-layout";

describe("cartografia da Mesa", () => {
  it("gera o mesmo território para a mesma semente", () => {
    expect(createAtlas("Véu", 0.7)).toEqual(createAtlas("Véu", 0.7));
    expect(createAtlas("Véu", 0.7)).not.toEqual(createAtlas("Trama", 0.7));
  });
  it("mantém malha completa, cidades em terra e distância mínima", () => {
    const map = createAtlas("Tadeon", 0.8);
    expect(map.cells).toHaveLength(ATLAS_WIDTH * ATLAS_HEIGHT);
    expect(new Set(map.cells.map((c) => c.x + ":" + c.y)).size).toBe(map.cells.length);
    expect(map.settlements.length).toBeLessThanOrEqual(8);
    map.settlements.forEach((s, index) => {
      const terrain = map.cells.find((c) => c.x === s.x && c.y === s.y)?.terrain;
      expect(["plain", "coast"]).toContain(terrain);
      map.settlements.slice(0, index).forEach((other) => expect(Math.hypot(s.x - other.x, s.y - other.y)).toBeGreaterThanOrEqual(9));
    });
  });
  it("aumentar o controle de terra não reduz área emersa", () => {
    const count = (land: number) => createAtlas("Fio", land).cells.filter((c) => c.terrain !== "ocean").length;
    expect(count(1)).toBeGreaterThanOrEqual(count(0));
  });
});

describe("layout de investigação", () => {
  it("alinha sem mudar o outro eixo", () => {
    const cards = [{ x: 20, y: 40 }, { x: 200, y: 100 }];
    expect(alignBoardPoints(cards, "x", "start")).toEqual([{ x: 20, y: 40 }, { x: 20, y: 100 }]);
    expect(alignBoardPoints(cards, "y", "center")).toEqual([{ x: 20, y: 70 }, { x: 200, y: 70 }]);
    expect(alignBoardPoints([], "x", "end")).toEqual([]);
  });
  it("limita as coordenadas e posiciona 80 cartões dentro do quadro", () => {
    expect(clampBoardPoint({ x: Infinity, y: -4 })).toEqual({ x: 0, y: 0 });
    expect(clampBoardPoint({ x: 9000, y: 9000 })).toEqual({ x: BOARD_WIDTH - CARD_WIDTH, y: BOARD_HEIGHT - CARD_HEIGHT });
    for (let i = 0; i < 80; i++) expect(clampBoardPoint(defaultBoardPoint(i))).toEqual(defaultBoardPoint(i));
  });
});
