/** Cartografia da Mesa. Elevação e biomas originais; curvas adaptadas do Azgaar. */
import { atlasContourChains } from "./tabletop-atlas-contours";
export type Terrain = "ocean" | "coast" | "plain" | "forest" | "mountain";
export type AtlasCell = { x: number; y: number; terrain: Terrain };
export type AtlasSettlement = { x: number; y: number; name: string };
export const ATLAS_WIDTH = 72;
export const ATLAS_HEIGHT = 44;
export const ATLAS_PALETTE: Record<Terrain, string> = {
  ocean: "#203740", coast: "#b8a17a", plain: "#777d58",
  forest: "#435e4c", mountain: "#a49b89",
};
function hash(seed: string) {
  let value = 2166136261;
  for (let i = 0; i < seed.length; i++) value = Math.imul(value ^ seed.charCodeAt(i), 16777619);
  return value >>> 0;
}
function noise(seed: number, x: number, y: number) {
  let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function field(seed: number, x: number, y: number, scale: number) {
  const a = x / scale, b = y / scale;
  const i = Math.floor(a), j = Math.floor(b);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const u = smooth(a - i), v = smooth(b - j);
  const mix = (l: number, r: number, t: number) => l + (r - l) * t;
  return mix(mix(noise(seed, i, j), noise(seed, i + 1, j), u),
    mix(noise(seed, i, j + 1), noise(seed, i + 1, j + 1), u), v);
}
export function createAtlas(seedText: string, land: number) {
  const seed = hash(seedText.trim().slice(0, 80) || "Tadeon");
  const threshold = 0.50 - Math.max(0, Math.min(1, Number.isFinite(land) ? land : 0.5)) * 0.22;
  const cells: AtlasCell[] = [];
  const heights = new Float64Array(ATLAS_WIDTH * ATLAS_HEIGHT);
  for (let y = 0; y < ATLAS_HEIGHT; y++) for (let x = 0; x < ATLAS_WIDTH; x++) {
    const edge = Math.max(Math.abs((x / (ATLAS_WIDTH - 1)) * 2 - 1), Math.abs((y / (ATLAS_HEIGHT - 1)) * 2 - 1));
    const h = 0.62 * field(seed, x, y, 18) + 0.28 * field(seed ^ 91, x, y, 7)
      + 0.10 * field(seed ^ 713, x, y, 2) - 0.52 * edge ** 3;
    const humidity = field(seed ^ 888, x, y, 10);
    const terrain: Terrain = h < threshold ? "ocean" : h < threshold + 0.045 ? "coast"
      : h > threshold + 0.29 ? "mountain" : humidity > 0.52 ? "forest" : "plain";
    cells.push({ x, y, terrain });
    heights[y * ATLAS_WIDTH + x] = h;
  }
  const settlements: AtlasSettlement[] = [];
  const names = ["Porto da Bruma", "Vale do Fio", "Arco de Cinza", "Vigília", "Pedra Velada", "Nó de Âmbar", "Última Margem", "Alto Véu"];
  const candidates = cells.filter((c) => c.terrain === "plain" || c.terrain === "coast")
    .sort((a, b) => noise(seed ^ 199, b.x, b.y) - noise(seed ^ 199, a.x, a.y));
  for (const c of candidates) {
    if (settlements.length >= names.length) break;
    if (settlements.every((s) => Math.hypot(s.x - c.x, s.y - c.y) >= 9))
      settlements.push({ x: c.x, y: c.y, name: names[settlements.length] });
  }
  const contours = atlasContourChains(ATLAS_WIDTH, ATLAS_HEIGHT, heights, [threshold + .08, threshold + .17, threshold + .26, threshold + .35]);
  return { cells, settlements, contours };
}
export type Atlas = ReturnType<typeof createAtlas>;

export async function atlasToPng(atlas: Atlas): Promise<File> {
  const canvas = document.createElement("canvas");
  const size = 24;
  canvas.width = ATLAS_WIDTH * size;
  canvas.height = ATLAS_HEIGHT * size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  for (const c of atlas.cells) {
    ctx.fillStyle = ATLAS_PALETTE[c.terrain];
    ctx.fillRect(c.x * size, c.y * size, size, size);
  }
  ctx.strokeStyle = "#e5d3a344";
  ctx.lineWidth = 1;
  for (const contour of atlas.contours) {
    ctx.beginPath();
    contour.points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x * size, y * size) : ctx.lineTo(x * size, y * size));
    if (contour.closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.font = "17px Georgia";
  ctx.textAlign = "center";
  for (const s of atlas.settlements) {
    const x = (s.x + .5) * size, y = (s.y + .5) * size;
    ctx.fillStyle = "#efe4c9"; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#1b2526"; ctx.strokeText(s.name, x, y - 13);
    ctx.fillText(s.name, x, y - 13);
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (!blob) reject(new Error("Não foi possível gerar o mapa."));
    else resolve(new File([blob], "atlas-tadeon.png", { type: "image/png" }));
  }, "image/png"));
}
