import atlas from "./tdv-lavores.json";

export const profundidades = [
  { name: "Fundação", marco: 0, cost: 2 },
  { name: "Desdobramento", marco: 4, cost: 3 },
  { name: "Culminância", marco: 12, cost: 4 },
] as const;

export const lavores = atlas.map(node => {
  const [layer, vertente, condition] = node.requirement.split("|").map(s => s.trim());
  const [chain] = condition.split(";");
  const parents = chain.startsWith("Requer ") ? chain.slice(7).split(" e ") : [];
  const threshold = condition.match(/(Ímpeto|Cadência|Nexo|Lastro) d(8|10)$/);
  const depth = profundidades.find(d => d.name === node.depth)!;
  return { ...node, layer, vertente: vertente.replace("Vertente ", ""), parents, condition,
    marco: depth.marco, cost: depth.cost, matrix: threshold?.[1], grade: threshold?.[2] === "10" ? 3 : 2 };
});
export type CatalogLavor = typeof lavores[number];
export const lavorByName = new Map(lavores.map(node => [node.name, node]));
export const lavorRecordId = (node: CatalogLavor) => "atlas:" + node.id;

export function accessLavor(node: CatalogLavor, marco: number, matrices: Record<string, number>, owned: Set<string>) {
  if (owned.has(node.name)) return "Já incorporado";
  if (marco < node.marco) return "Disponível no Marco " + node.marco;
  const missing = node.parents.filter(name => !owned.has(name));
  if (missing.length) return "Requer " + missing.join(" e ");
  if (node.matrix && matrices[node.matrix] < node.grade) return "Requer " + node.matrix + " d" + (node.grade === 3 ? 10 : 8);
  return "";
}
